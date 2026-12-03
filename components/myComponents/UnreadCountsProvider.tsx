"use client"

import { createSupabaseBrowserClient } from "@/lib/supabase"
import { getNotInterestedAuthorIds } from "@/lib/preferences"
import { getEnabledNotificationTypes, getNotificationPreferences } from "@/lib/notification-preferences"
import { usePathname } from "next/navigation"
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react"

interface UnreadCounts {
    notifications: number
    messages: number
    posts: number
    markNotificationsRead: () => Promise<void>
    refreshCounts: () => Promise<void>
    markMessagesRead: () => void
    markPostsRead: () => void
}

const UnreadCountsContext = createContext<UnreadCounts | null>(null)

export function UnreadCountsProvider({ children }: { children: React.ReactNode }) {
    const pathname = usePathname()
    const previousPathname = useRef(pathname)
    const [userId, setUserId] = useState<string | null>(null)
    const [notifications, setNotifications] = useState(0)
    const [messages, setMessages] = useState(0)
    const [posts, setPosts] = useState(0)

    const loadCounts = useCallback(async () => {
        const client = createSupabaseBrowserClient()
        const { data: { user }, error: userError } = await client.auth.getUser()
        if (userError || !user) {
            setUserId(null)
            setNotifications(0)
            setMessages(0)
            return
        }

        setUserId(user.id)
        const { data: profile, error: profileError } = await client
            .from("profiles")
            .select("settings")
            .eq("id", user.id)
            .maybeSingle()
        if (profileError) {
            console.error("Unable to load notification settings:", profileError)
        }
        const notificationSettings = getNotificationPreferences(profile?.settings)
        let notInterestedAuthorIds: string[] = []
        try {
            notInterestedAuthorIds = await getNotInterestedAuthorIds(user.id)
        } catch (preferenceError) {
            console.error("Unable to load not-interested authors:", preferenceError)
        }
        let notificationQuery = client
            .from("notifications")
            .select("id", { count: "exact", head: true })
            .eq("user_id", user.id)
            .eq("read", false)
            .neq("type", "message")
        if (notInterestedAuthorIds.length > 0) {
            notificationQuery = notificationQuery.not("actor_id", "in", `(${notInterestedAuthorIds.join(",")})`)
        }
        const enabledTypes = getEnabledNotificationTypes(notificationSettings)
        if (enabledTypes.length > 0) notificationQuery = notificationQuery.in("type", enabledTypes)
        const [notificationResult, messageResult, followRequestResult] = await Promise.all([
            enabledTypes.length > 0 ? notificationQuery : Promise.resolve({ count: 0, error: null }),
            client.from("messages").select("id", { count: "exact", head: true }).eq("recipient", user.id).eq("read", false),
            client.from("follow_requests").select("id", { count: "exact", head: true }).eq("target_id", user.id).eq("status", "pending"),
        ])

        if (!notificationResult.error && !followRequestResult.error) {
            setNotifications((notificationResult.count ?? 0) + (followRequestResult.count ?? 0))
        }
        if (!messageResult.error) setMessages(messageResult.count ?? 0)
    }, [])

    useEffect(() => {
        queueMicrotask(() => void loadCounts())
    }, [loadCounts, pathname])

    useEffect(() => {
        const client = createSupabaseBrowserClient()
        const channel = client
            .channel("sidebar-unread-counts")
            .on("postgres_changes", { event: "INSERT", schema: "public", table: "notifications" }, (payload) => {
                if (payload.new.user_id !== userId) return
                void loadCounts()
            })
            .on("postgres_changes", { event: "UPDATE", schema: "public", table: "notifications" }, (payload) => {
                if (payload.new.user_id !== userId) return
                if (payload.old.read !== payload.new.read) void loadCounts()
            })
            .on("postgres_changes", { event: "DELETE", schema: "public", table: "notifications" }, (payload) => {
                if (payload.old.user_id === userId) void loadCounts()
            })
            .on("postgres_changes", { event: "*", schema: "public", table: "follow_requests" }, (payload) => {
                const newTargetId = (payload.new as { target_id?: string }).target_id
                const oldTargetId = (payload.old as { target_id?: string }).target_id
                if (newTargetId === userId || oldTargetId === userId) void loadCounts()
            })
            .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages" }, (payload) => {
                if (
                    payload.new.recipient !== userId
                    || payload.new.read !== false
                ) return
                setMessages((count) => count + 1)
            })
            .on("postgres_changes", { event: "UPDATE", schema: "public", table: "messages" }, (payload) => {
                if (payload.new.recipient !== userId) return
                if (payload.old.read === false && payload.new.read === true) {
                    setMessages((count) => Math.max(0, count - 1))
                }
            })
            .on("postgres_changes", { event: "INSERT", schema: "public", table: "posts" }, () => {
                if (pathname !== "/") setPosts((count) => count + 1)
            })
            .subscribe()

        return () => {
            void client.removeChannel(channel)
        }
    }, [loadCounts, pathname, userId])

    const markNotificationsRead = useCallback(async () => {
        const client = createSupabaseBrowserClient()
        let targetUserId = userId
        if (!targetUserId) {
            const { data: { user }, error: userError } = await client.auth.getUser()
            if (userError) {
                console.error("Unable to load notification user:", userError)
                return
            }
            targetUserId = user?.id ?? null
        }
        if (!targetUserId) return

        const { error } = await client
            .from("notifications")
            .update({ read: true })
            .eq("user_id", targetUserId)
            .eq("read", false)
            .neq("type", "message")
        if (error) {
            console.error("Unable to mark notifications as read:", error)
            return
        }
        await loadCounts()
    }, [loadCounts, userId])

    useEffect(() => {
        if (previousPathname.current === "/notifications" && pathname !== "/notifications") {
            void markNotificationsRead()
        }
        previousPathname.current = pathname
    }, [markNotificationsRead, pathname])

    const markMessagesRead = useCallback(() => {
        setMessages(0)
        if (!userId) return
        void createSupabaseBrowserClient()
            .from("messages")
            .update({ read: true })
            .eq("recipient", userId)
            .eq("read", false)
    }, [userId])

    const markPostsRead = useCallback(() => {
        setPosts(0)
    }, [])

    const value = useMemo(() => ({
        notifications,
        messages,
        posts,
        markNotificationsRead,
        refreshCounts: loadCounts,
        markMessagesRead,
        markPostsRead,
    }), [loadCounts, markMessagesRead, markNotificationsRead, markPostsRead, messages, notifications, posts])

    return <UnreadCountsContext.Provider value={value}>{children}</UnreadCountsContext.Provider>
}

export function useUnreadCounts() {
    const value = useContext(UnreadCountsContext)
    if (!value) throw new Error("useUnreadCounts must be used inside UnreadCountsProvider")
    return value
}
