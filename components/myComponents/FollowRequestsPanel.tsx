"use client"

import { useCallback, useEffect, useState } from "react"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { createSupabaseBrowserClient } from "@/lib/supabase"
import { toast } from "@/lib/toast"
import UserNameWithBadge from "./UserNameWithBadge"

interface FollowRequest {
    id: string
    requesterId: string
    name: string
    username: string
    avatar: string
}

export default function FollowRequestsPanel() {
    const [requests, setRequests] = useState<FollowRequest[]>([])
    const [loading, setLoading] = useState(true)
    const [busyRequestId, setBusyRequestId] = useState<string | null>(null)

    const loadRequests = useCallback(async () => {
        setLoading(true)
        try {
            const client = createSupabaseBrowserClient()
            const { data: { user }, error: authError } = await client.auth.getUser()
            if (authError) throw authError
            if (!user) {
                setRequests([])
                return
            }

            const { data: rows, error: requestsError } = await client
                .from("follow_requests")
                .select("id, requester_id")
                .eq("target_id", user.id)
                .eq("status", "pending")
                .order("created_at", { ascending: false })
            if (requestsError) throw requestsError

            const requesterIds = (rows ?? []).map((row) => row.requester_id)
            const { data: profiles, error: profilesError } = requesterIds.length
                ? await client
                    .from("profiles")
                    .select("id, full_name, username, avatar_url")
                    .in("id", requesterIds)
                : { data: [], error: null }
            if (profilesError) throw profilesError

            const profilesById = new Map((profiles ?? []).map((profile) => [profile.id, profile]))
            setRequests((rows ?? []).flatMap((row) => {
                const profile = profilesById.get(row.requester_id)
                if (!profile) return []
                return [{
                    id: row.id,
                    requesterId: row.requester_id,
                    name: profile.full_name || profile.username || "Echo user",
                    username: profile.username || "account",
                    avatar: profile.avatar_url || "",
                }]
            }))
        } catch (error) {
            console.error("Unable to load follow requests:", error)
            toast.error("Unable to load follow requests", "Please try again.")
        } finally {
            setLoading(false)
        }
    }, [])

    useEffect(() => {
        let cancelled = false
        queueMicrotask(() => {
            if (!cancelled) void loadRequests()
        })
        return () => {
            cancelled = true
        }
    }, [loadRequests])

    const respond = async (request: FollowRequest, accept: boolean) => {
        if (busyRequestId) return
        setBusyRequestId(request.id)

        try {
            const client = createSupabaseBrowserClient()
            const { data: { user }, error: authError } = await client.auth.getUser()
            if (authError) throw authError
            if (!user) throw new Error("You must be signed in to manage follow requests.")

            if (accept) {
                const { error: followError } = await client
                    .from("follows")
                    .upsert(
                        { follower_id: request.requesterId, following_id: user.id },
                        { onConflict: "follower_id,following_id", ignoreDuplicates: true }
                    )
                if (followError) throw followError
            }

            const { error: updateError } = await client
                .from("follow_requests")
                .update({ status: accept ? "accepted" : "declined" })
                .eq("id", request.id)
                .eq("target_id", user.id)
                .eq("status", "pending")
            if (updateError) throw updateError

            setRequests((current) => current.filter((item) => item.id !== request.id))
            toast.success(accept ? "Follow request accepted" : "Follow request declined")
        } catch (error) {
            console.error("Unable to respond to follow request:", error)
            toast.error("Unable to update follow request", "Please try again.")
        } finally {
            setBusyRequestId(null)
        }
    }

    return (
        <section className="flex flex-col border border-neutral-800">
            <h2 className="border-b border-neutral-800 px-4 py-3 text-sm font-semibold">
                Follow requests
            </h2>
            {loading ? (
                <p className="px-4 py-3 text-xs text-muted-foreground">Loading requests...</p>
            ) : requests.length === 0 ? (
                <p className="px-4 py-3 text-xs text-muted-foreground">No pending follow requests.</p>
            ) : (
                <ul className="divide-y divide-neutral-800">
                    {requests.map((request) => (
                        <li key={request.id} className="flex items-center justify-between gap-3 px-4 py-3">
                            <div className="flex min-w-0 items-center gap-2.5">
                                <Avatar className="size-8 shrink-0">
                                    {request.avatar ? <AvatarImage src={request.avatar} alt={request.name} /> : null}
                                    <AvatarFallback>{request.name.slice(0, 2).toUpperCase()}</AvatarFallback>
                                </Avatar>
                                <span className="flex min-w-0 flex-col">
                                    <UserNameWithBadge
                                        userId={request.requesterId}
                                        username={request.username}
                                        name={request.name}
                                        className="truncate text-xs font-semibold"
                                    />
                                    <span className="truncate text-[11px] text-muted-foreground">@{request.username}</span>
                                </span>
                            </div>
                            <div className="flex shrink-0 gap-2">
                                <Button
                                    type="button"
                                    size="sm"
                                    disabled={busyRequestId !== null}
                                    onClick={() => void respond(request, false)}
                                    variant="outline"
                                >
                                    Decline
                                </Button>
                                <Button
                                    type="button"
                                    size="sm"
                                    disabled={busyRequestId !== null}
                                    onClick={() => void respond(request, true)}
                                >
                                    Accept
                                </Button>
                            </div>
                        </li>
                    ))}
                </ul>
            )}
        </section>
    )
}
