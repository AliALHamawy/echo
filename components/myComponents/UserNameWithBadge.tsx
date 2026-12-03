"use client"

import { BadgeCheck } from "lucide-react"
import { backend } from "@/lib/backend"
import { cn } from "@/lib/utils"

type UserNameWithBadgeProps = {
  userId?: string | null
  name: string
  className?: string
  nameClassName?: string
}

export default function UserNameWithBadge({
  userId,
  name,
  className,
  nameClassName,
}: UserNameWithBadgeProps) {
  const isCurrentUser = Boolean(
    userId && backend.authStore.record?.id === userId
  )

  return (
    <span className={cn("inline-flex min-w-0 items-center gap-1", className)}>
      <span className={cn("min-w-0", nameClassName)}>{name}</span>
      {isCurrentUser ? (
        <BadgeCheck
          aria-label="Verified"
          role="img"
          className="size-4 shrink-0 text-amber-400"
        />
      ) : null}
    </span>
  )
}
