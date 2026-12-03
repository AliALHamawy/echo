import { Skeleton } from "@/components/ui/skeleton";

export function ConversationSkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      className="flex h-full min-h-0 w-full flex-col overflow-hidden"
    >
      <span className="sr-only">Loading conversation...</span>

      <div className="flex shrink-0 items-center gap-3 border-b border-border p-3 py-4">
        <Skeleton className="h-6 w-6 rounded-none" />
        <Skeleton className="size-8 rounded-full" />
        <div className="flex flex-col gap-2">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-2.5 w-20" />
        </div>
        <Skeleton className="ml-auto size-8 rounded-none" />
      </div>

      <div className="min-h-0 flex-1 overflow-hidden px-4 py-6">
        <div className="mb-8 flex justify-center">
          <Skeleton className="h-6 w-14 rounded-none" />
        </div>
        <div className="flex flex-col gap-6">
          <div className="flex items-end gap-2 self-start">
            <Skeleton className="size-8 shrink-0 rounded-full" />
            <div className="flex flex-col gap-2">
              <Skeleton className="h-10 w-36 rounded-none" />
              <Skeleton className="h-10 w-28 rounded-none" />
            </div>
          </div>
          <div className="flex items-end gap-2 self-end">
            <Skeleton className="h-10 w-24 rounded-none" />
            <Skeleton className="size-8 shrink-0 rounded-full" />
          </div>
          <div className="flex items-end gap-2 self-start">
            <Skeleton className="size-8 shrink-0 rounded-full" />
            <Skeleton className="h-10 w-20 rounded-none" />
          </div>
        </div>
      </div>

      <div className="flex shrink-0 items-center justify-center bg-background py-4">
        <div className="flex w-[90%] max-w-xl items-end gap-2">
          <Skeleton className="h-12 flex-1 rounded-none" />
          <Skeleton className="h-12 w-12 shrink-0 rounded-none" />
        </div>
      </div>
    </div>
  );
}
