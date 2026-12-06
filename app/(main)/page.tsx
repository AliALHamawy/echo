"use client"

import MyCard from "@/components/myComponents/MyCard"
import QuickPost from "@/components/myComponents/QuickPost"
import { fetchFeedPosts, type Post } from "@/lib/posts"
import { PostSkeleton } from "@/components/ui/skeletons/PostSkeleton"
import { useDelayedLoading } from "@/lib/loading"
import { useCallback, useEffect, useState } from "react"
import { Suspense } from "react"
import { createSupabaseBrowserClient } from "@/lib/supabase"

export default function Home() {
  const [posts, setPosts] = useState<Post[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const showSkeleton = useDelayedLoading(loading && posts.length === 0)

  const loadPosts = useCallback(async () => {
    setLoading(true)

    const result = await fetchFeedPosts()
    setPosts(result.posts)
    setError(result.error ?? "")
    setLoading(false)
  }, [])

  useEffect(() => {
    void Promise.resolve().then(loadPosts)
  }, [loadPosts])

  useEffect(() => {
    let active = true
    const channel = createSupabaseBrowserClient()
      .channel("public:posts")
      .on("postgres_changes", { event: "*", schema: "public", table: "posts" }, (payload) => {
        if (!active) return
        if (payload.eventType === "DELETE") {
          setPosts((current) => current.filter((post) => post.id !== String(payload.old.id)))
          return
        }

        const postId = String(payload.new.id)
        void fetchFeedPosts().then((result) => {
          if (!active || result.error) return
          setPosts((current) => {
            const updated = result.posts.find((post) => post.id === postId)
            if (!updated) return current
            const withoutUpdated = current.filter((post) => post.id !== postId)
            return payload.eventType === "INSERT" ? [updated, ...withoutUpdated] : [updated, ...withoutUpdated]
          })
        })
      })
      .subscribe()

    return () => {
      active = false
      void createSupabaseBrowserClient().removeChannel(channel)
    }
  }, [])

  return (
    <Suspense fallback={<PostSkeleton />}>
      <div className="flex flex-col p-3 gap-3">
        <QuickPost onPostCreated={() => void loadPosts()} />
        {error ? (
          <div className="rounded-none border border-neutral-800 bg-neutral-900/50 p-4 text-sm">
            <p className="text-destructive">{error}</p>
            <button
              type="button"
              onClick={() => void loadPosts()}
              className="mt-3 rounded-none text-xs font-medium underline underline-offset-2"
            >
              Try again
            </button>
          </div>
        ) : null}
        <div className="flex flex-col gap-2">
          {showSkeleton ? (
            <><PostSkeleton /><PostSkeleton /></>
          ) : null}
          {!loading && posts.length === 0 && !error ? (
            <p className="p-4 text-sm text-muted-foreground">No posts yet. Share the first update.</p>
          ) : null}
          {posts.filter((post) => post && typeof post === "object" && post.id).map((post) => (
            <MyCard key={post.id} post={post} onPostChanged={() => void loadPosts()} />
          ))}
        </div>
      </div>
    </Suspense>
  )
}
