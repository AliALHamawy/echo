"use client"

import MyCard from "@/components/myComponents/MyCard"
import { SearchSkeleton } from "@/components/ui/skeletons/SearchSkeleton"
import { useDelayedLoading } from "@/lib/loading"
import { fetchFeedPosts, type Post } from "@/lib/posts"
import { extractHashtags, normalizeHashtag } from "@/lib/hashtags"
import { useEffect, useState } from "react"

interface SearchPostsResProps {
    query?: string
}

function filterPosts(posts: Post[], query: string) {
    const term = query.trim()
    if (!term) return []

    if (term.startsWith("#")) {
        const searchedTag = normalizeHashtag(term)
        if (!searchedTag) return []

        return posts.filter((post) => (
            extractHashtags(post.postDescription)
                .some((tag) => normalizeHashtag(tag) === searchedTag)
        ))
    }

    const lowerTerm = term.toLowerCase()
    return posts.filter((post) => (
        post.postDescription.toLowerCase().includes(lowerTerm)
        || post.name.toLowerCase().includes(lowerTerm)
        || post.userName.toLowerCase().includes(lowerTerm)
    ))
}

export default function SearchPostsRes({ query = "" }: SearchPostsResProps) {
    const [posts, setPosts] = useState<Post[]>([])
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState("")
    const term = query.trim()
    const showSkeleton = useDelayedLoading(loading && Boolean(term))

    useEffect(() => {
        let cancelled = false

        const timer = window.setTimeout(async () => {
            if (!term) {
                setPosts([])
                setLoading(false)
                setError("")
                return
            }

            setLoading(true)
            setError("")

            const result = await fetchFeedPosts()
            if (cancelled) return

            if (result.error) {
                setPosts([])
                setError(result.error)
            } else {
                setPosts(filterPosts(result.posts, term))
            }
            setLoading(false)
        }, 250)

        return () => {
            cancelled = true
            window.clearTimeout(timer)
        }
    }, [term])

    const reloadPosts = async () => {
        const result = await fetchFeedPosts()
        if (result.error) {
            setError(result.error)
            return
        }
        setPosts(filterPosts(result.posts, term))
    }

    if (!term) {
        return <p className="w-full border border-neutral-800 p-4 text-sm text-muted-foreground">Enter a search term to find posts.</p>
    }

    if (showSkeleton) return <SearchSkeleton variant="posts" />
    if (error) return <p className="w-full border border-destructive/40 p-4 text-sm text-destructive">{error}</p>
    if (posts.length === 0) {
        return <p className="w-full border border-neutral-800 p-4 text-sm text-muted-foreground">No posts found matching your search</p>
    }

    return (
        <div className="flex w-full flex-col gap-3">
            {posts.map((post) => (
                <MyCard key={post.id} post={post} onPostChanged={() => void reloadPosts()} />
            ))}
        </div>
    )
}
