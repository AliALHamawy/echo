"use client"

import MyCard from "@/components/myComponents/MyCard"
import { fetchPostById, type Post } from "@/lib/posts"
import { ArrowLeft } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { use, useEffect, useState } from "react"

interface PostRouteProps {
    params: Promise<{ id: string }>
}

export default function PostRoute({ params }: PostRouteProps) {
    const { id } = use(params)
    const router = useRouter()
    const [post, setPost] = useState<Post | null>(null)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState("")

    useEffect(() => {
        let active = true

        const loadPost = async () => {
            const result = await fetchPostById(id)
            if (!active) return
            setPost(result.post)
            setError(result.error ?? "")
            setLoading(false)
        }

        void loadPost()
        return () => {
            active = false
        }
    }, [id])

    const refreshPost = async () => {
        const result = await fetchPostById(id)
        if (result.error) {
            setError(result.error)
            return
        }
        if (result.post) setPost(result.post)
    }

    if (loading) {
        return <p className="p-5 text-sm text-muted-foreground">Loading post...</p>
    }

    if (error || !post) {
        return <p className="p-5 text-sm text-destructive">{error || "Post not found."}</p>
    }

    return (
        <main className="mx-auto w-full max-w-2xl p-3">
            <Link
                href="/"
                className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
                <ArrowLeft className="size-4" />
                Back to feed
            </Link>
            <MyCard post={post} alwaysShowComments onPostChanged={() => void refreshPost()} onPostDeleted={() => router.push("/")} />
        </main>
    )
}
