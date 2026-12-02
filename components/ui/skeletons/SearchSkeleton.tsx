import { Skeleton } from "@/components/ui/skeleton"
import { PostSkeleton } from "@/components/ui/skeletons/PostSkeleton"

interface SearchSkeletonProps {
  variant?: "people" | "posts"
}

export function SearchSkeleton({ variant = "people" }: SearchSkeletonProps) {
  if (variant === "posts") {
    return (
      <div className="flex w-full flex-col gap-3" aria-label="Loading posts">
        {[0, 1, 2].map((row) => <PostSkeleton key={row} />)}
      </div>
    )
  }

  return (
    <div className="flex w-full flex-col gap-3" aria-label="Loading people">
      {[0, 1, 2].map((row) => (
        <div key={row} className="flex items-center gap-3">
          <Skeleton className="size-10 rounded-full" />
          <div className="flex flex-1 flex-col gap-2">
            <Skeleton className="h-3 w-32" />
            <Skeleton className="h-2.5 w-24" />
          </div>
        </div>
      ))}
    </div>
  )
}
