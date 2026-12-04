"use client"

import { createSupabaseBrowserClient } from "@/lib/supabase"
import { getNotInterestedAuthorIds } from "@/lib/preferences"
import { getEnabledNotificationTypes, getNotificationPreferences } from "@/lib/notification-preferences"
import { canShowBrowserNotifications, triggerSystemNotification } from "@/lib/browser-notifications"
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

const browserNotificationBodies: Record<string, string> = {
    follow: "Someone started following you.",
    follow_request: "Someone requested to follow you.",
    comment: "Someone commented on your post.",
    mention: "Someone mentioned you in a post.",
    like: "Someone liked your post.",
    post: "Someone shared a new post.",
}

function isViewingConversation(senderId: string) {
    return typeof window !== "undefined"
        && typeof document !== "undefined"
        && document.visibilityState === "visible"
        && window.location.pathname === "/messages/singleMessage"
        && new URLSearchParams(window.location.search).get("userId") === senderId
}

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
        const notifyIncomingMessage = async (record: { id: string; sender: string; text: string }) => {
            if (!canShowBrowserNotifications() || isViewingConversation(record.sender)) return

            const { data: senderProfile, error } = await client
                .from("profiles")
                .select("full_name, username")
                .eq("id", record.sender)
                .maybeSingle()
            if (error) console.error("Unable to load message sender for browser notification:", error)
            if (isViewingConversation(record.sender)) return

            const senderName = senderProfile?.full_name || senderProfile?.username || "Someone"
            const preview = record.text.trim().slice(0, 120) || "You have a new message."
            void triggerSystemNotification({
                title: "Echo — New Message",
                body: `${senderName}: ${preview}`,
                tag: `echo-message:${record.id}`,
                url: `/messages/singleMessage?userId=${encodeURIComponent(record.sender)}`,
            })
        }

        const channel = client
            .channel("sidebar-unread-counts")
            .on("postgres_changes", { event: "INSERT", schema: "public", table: "notifications" }, (payload) => {
                const record = payload.new as {
                    id: string
                    user_id: string
                    type: string
                    post_id: string | null
                }
                if (record.user_id !== userId) return
                void loadCounts()
                if (typeof document !== "undefined" && document.visibilityState === "hidden") {
                    void triggerSystemNotification({
                        title: "Echo — New Notification",
                        body: browserNotificationBodies[record.type] ?? "You have new activity.",
                        tag: `echo-notification:${record.id}`,
                        url: record.post_id ? `/posts/${record.post_id}` : "/notifications",
                    })
                }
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
                const record = payload.new as {
                    id: string
                    sender: string
                    recipient: string
                    text: string
                    read: boolean
                }
                if (
                    record.recipient !== userId
                    || record.sender === userId
                    || record.read
                ) return
                setMessages((count) => count + 1)
                void notifyIncomingMessage(record)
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
