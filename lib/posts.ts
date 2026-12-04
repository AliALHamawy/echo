import type { BackendRecord } from "@/lib/backend"
import { backend } from "@/lib/backend"
import { createSupabaseBrowserClient } from "@/lib/supabase"
import { getNotInterestedAuthorIds } from "@/lib/preferences"

export interface Post {
    id: string
    authorId: string
    name: string
    userName: string
    userAvatar: string
    postDescription: string
    createdAt: string
    numberOfLikes: number
    numberOfComments: number
    numberOfShares: number
    isPinned: boolean
    commentsEnabled: boolean
    likedByViewer: boolean
}

type PostRecord = BackendRecord & {
    author: string | BackendRecord
    content?: string | null
    commentsEnabled?: boolean
    likes?: number
    comments?: number
    numberOfLikes?: number
    numberOfComments?: number
    likedByViewer?: boolean
    is_pinned?: boolean
    expand?: {
        author?: BackendRecord & {
            name?: string
            display_name?: string
            full_name?: string
            username?: string
            userName?: string
            avatar?: string
            avatar_url?: string
        }
    }
}

export function formatPostTime(created: string) {
    const elapsedSeconds = Math.max(0, (Date.now() - new Date(created).getTime()) / 1000)
    const units = [
        { label: "d", seconds: 86400 },
        { label: "h", seconds: 3600 },
        { label: "m", seconds: 60 },
    ]

    for (const unit of units) {
        if (elapsedSeconds >= unit.seconds) {
            return `${Math.floor(elapsedSeconds / unit.seconds)}${unit.label}`
        }
    }

    return "Just now"
}

export function getErrorMessage(error: unknown, fallback: string): string {
    if (error instanceof Error && error.message) return error.message
    if (typeof error === "string" && error.length > 0) return error
    if (error && typeof error === "object") {
        const message = (error as { message?: unknown }).message
        if (typeof message === "string" && message.length > 0) return message
    }
    return fallback
}

function isRenderableRecord(record: unknown): record is BackendRecord {
    return Boolean(record && typeof record === "object" && "id" in (record as BackendRecord))
}

export function toPosts(records: unknown): Post[] {
    if (!Array.isArray(records)) return []
    return sortPostsPinnedFirst(records.filter(isRenderableRecord).map(toPost))
}

export function sortPostsPinnedFirst(posts: Post[]): Post[] {
    return posts
        .map((post, index) => ({ post, index }))
        .sort((left, right) => (
            Number(right.post.isPinned) - Number(left.post.isPinned)
            || left.index - right.index
        ))
        .map(({ post }) => post)
}

export async function fetchFeedPosts(): Promise<{ posts: Post[]; error: string | null }> {
    try {
        const currentUserId = (await createSupabaseBrowserClient().auth.getUser()).data.user?.id
        const notInterestedAuthorIds = await getNotInterestedAuthorIds(currentUserId)
        const records = await backend.collection("posts").getFullList({
            sort: "-created",
            expand: "author",
            requestKey: null,
            not: notInterestedAuthorIds.length > 0
                ? [{ column: "author_id", operator: "in", value: `(${notInterestedAuthorIds.join(",")})` }]
                : [],
        })

        return {
            posts: toPosts(records),
            error: null,
        }
    } catch (error) {
        console.error("Unable to load feed posts:", error)
        return {
            posts: [],
            error: getErrorMessage(error, "Could not load posts."),
        }
    }
}

export async function fetchPostById(id: string): Promise<{ post: Post | null; error: string | null }> {
    try {
        const records = await backend.collection("posts").getFullList({
            filter: `id = "${id}"`,
            expand: "author",
            requestKey: null,
        })
        const record = Array.isArray(records) ? records.find(isRenderableRecord) : undefined
        return {
            post: record ? toPost(record) : null,
            error: null,
        }
    } catch (error) {
        console.error("Unable to load post:", error)
        return {
            post: null,
            error: getErrorMessage(error, "Could not load this post."),
        }
    }
}

export function toPost(record: BackendRecord): Post {
    const post = record as PostRecord
    const author = post.expand?.author ?? (
        typeof post.author === "object" && post.author !== null
            ? post.author
            : undefined
    )
    const name = author?.name || author?.display_name || author?.full_name || author?.username || author?.userName || ""
    const username = author?.username || author?.userName || ""
    const avatar = author?.avatar || author?.avatar_url
    const userAvatar = avatar && author.collectionId
        ? backend.files.getURL(author, avatar)
        : ""
    return {
        id: post.id,
        authorId: typeof post.author === "string" ? post.author : String(post.author?.id ?? ""),
        name,
        userName: username ? `@${username.replace(/^@/, "")}` : "",
        userAvatar,
        postDescription: String(post.content ?? ""),
        createdAt: formatPostTime(post.created),
        numberOfLikes: post.numberOfLikes ?? post.likes ?? 0,
        numberOfComments: post.numberOfComments ?? post.comments ?? 0,
        numberOfShares: 0,
        isPinned: post.is_pinned === true,
        commentsEnabled: post.commentsEnabled !== false,
        likedByViewer: post.likedByViewer === true,
    }
}