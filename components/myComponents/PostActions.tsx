"use client"

import { Check, Heart, MessageCircle, Share2 } from "lucide-react"
import { useEffect, useState } from "react"
import { backend } from "@/lib/backend"
import { cn } from "@/lib/utils"
import { createSupabaseBrowserClient } from "@/lib/supabase"

interface PostActionsProps {
    postId: string
    likes: number
    comments: number
    likedByViewer: boolean
    commentsEnabled: boolean
    onCommentsClick: () => void
}

const PostActions = ({
    postId,
    likes: initialLikes,
    comments,
    likedByViewer: initialLiked,
    commentsEnabled,
    onCommentsClick,
}: PostActionsProps) => {
    const [likes, setLikes] = useState(initialLikes)
    const [liked, setLiked] = useState(initialLiked)
    const [isBusy, setIsBusy] = useState(false)
    const [error, setError] = useState("")
    const [copied, setCopied] = useState(false)

    useEffect(() => {
        const loadInteractions = async () => {
            try {
                const [postInteractions, likesResult] = await Promise.all([
                    backend.collection("post").getFullList<{
                        postInteractions: string
                        author: string
                        kind: "like"
                    }>({ requestKey: null }),
                    createSupabaseBrowserClient().from("likes").select("user_id").eq("post_id", postId),
                ])
                if (likesResult.error) throw likesResult.error
                const users = new Set(
                    postInteractions
                        .filter((record) => record.postInteractions === postId && record.kind === "like")
                        .map((record) => record.author)
                )
                for (const like of likesResult.data ?? []) users.add(like.user_id)
                const user = backend.authStore.record
                setLikes(users.size)
                setLiked(user ? users.has(user.id) : false)
            } catch {
                // Keep the post's initial values if interaction hydration is unavailable.
            }
        }

        void loadInteractions()

        const client = createSupabaseBrowserClient()
        const channel = client
            .channel(`post-engagement:${postId}`)
            .on("postgres_changes", { event: "*", schema: "public", table: "likes", filter: `post_id=eq.${postId}` }, () => {
                void loadInteractions()
            })
            .on("postgres_changes", { event: "*", schema: "public", table: "post_interactions", filter: `post_id=eq.${postId}` }, () => {
                void loadInteractions()
            })
            .subscribe()

        return () => {
            void client.removeChannel(channel)
        }
    }, [postId])

    const toggleLike = async () => {
        const user = backend.authStore.record
        if (!user || isBusy) return

        const isActive = liked
        const count = likes
        const nextActive = !isActive

        setLiked(nextActive)
        setLikes(Math.max(0, count + (nextActive ? 1 : -1)))
        setIsBusy(true)
        setError("")

        try {
            const filter = `postInteractions = "${postId}" && author = "${user.id}" && kind = "like"`
            const existing = await backend.collection("post").getFirstListItem(filter).catch(() => null)
            if (nextActive && !existing) {
                await backend.collection("post").create({ postInteractions: postId, author: user.id, kind: "like" })
            } else if (!nextActive && existing) {
                await backend.collection("post").delete(existing.id)
            }

        } catch (interactionError) {
            setLiked(isActive)
            setLikes(count)
            setError(interactionError instanceof Error ? interactionError.message : "Unable to save this interaction.")
        } finally {
            setIsBusy(false)
        }

    }

    const copyPostLink = async () => {
        try {
            await navigator.clipboard.writeText(`${window.location.origin}/posts/${postId}`)
            setCopied(true)
            setError("")
            window.setTimeout(() => setCopied(false), 1800)
        } catch (copyError) {
            setError(copyError instanceof Error ? copyError.message : "Unable to copy the post link.")
        }
    }

    return (
        <div className="flex items-center gap-5 text-muted-foreground">
            <button type="button" onClick={() => void toggleLike()} className={cn("flex items-center gap-1.5 transition-colors hover:text-foreground", liked && "text-rose-500 hover:text-rose-500")} aria-label={liked ? "Unlike post" : "Like post"}>
                <Heart className={cn("size-4", liked && "fill-current")} />
                <span className="text-xs">{likes}</span>
            </button>
            {commentsEnabled && (
                <button type="button" onClick={onCommentsClick} className="flex items-center gap-1.5 transition-colors hover:text-foreground" aria-label="View comments">
                    <MessageCircle className="size-4" />
                    <span className="text-xs">{comments}</span>
                </button>
            )}
            <button type="button" onClick={() => void copyPostLink()} className={cn("ml-auto flex items-center gap-1.5 transition-colors hover:text-foreground", copied && "text-emerald-500 hover:text-emerald-500")} aria-label={copied ? "Link copied to clipboard" : "Copy post link"} title={copied ? "Link copied to clipboard" : "Copy post link"}>
                {copied ? <Check className="size-4" /> : <Share2 className="size-4" />}
            </button>
            {error && <span className="text-xs text-destructive">{error}</span>}
        </div>
    )
}

export default PostActions