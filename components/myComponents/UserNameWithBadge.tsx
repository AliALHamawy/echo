"use client"

import { BadgeCheck } from "lucide-react"
import { cn } from "@/lib/utils"

const PLATFORM_CREATOR_USERNAME = "ali_alhamawy"

type UserNameWithBadgeProps = {
  userId?: string | null
  username?: string | null
  name: string
  className?: string
  nameClassName?: string
}

type CreatorIdentity = {
  username?: string | null
}

export function isVerifiedCreator(user: CreatorIdentity): boolean {
  return user.username?.trim().toLowerCase().replace(/^@/, "") === PLATFORM_CREATOR_USERNAME
}

export default function UserNameWithBadge({
  username,
  name,
  className,
  nameClassName,
}: UserNameWithBadgeProps) {
  const isPlatformCreator = isVerifiedCreator({ username })

  return (
    <span className={cn("inline-flex min-w-0 items-center gap-1", className)}>
      <span className={cn("min-w-0", nameClassName)}>{name}</span>
      {isPlatformCreator ? (
        <BadgeCheck
          aria-label="Verified platform creator"
          role="img"
          className="size-4 shrink-0 text-amber-400"
        />
      ) : null}
    </span>
  )
}
