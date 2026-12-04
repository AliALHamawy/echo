"use client"

import { useEffect, useState } from "react"
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuItem, DropdownMenuContent, DropdownMenuSeparator } from "@/components/ui/dropdown-menu"
import { Ban, BellOff, Ellipsis, User, ChevronLeft, MessageSquareOff } from "lucide-react"
import Link from 'next/link'
import { getProfileHref } from "@/lib/profile"
import UserNameWithBadge from "./UserNameWithBadge"

interface MessageHeaderProps {
    name: string
    username: string
    lastSeen: string
    avtarImage: string
    avatarFallback: string
    profileUserId?: string
    blockedByCurrentUser: boolean
    blockedCurrentUser: boolean
    blockActionPending: boolean
    onToggleBlock: () => Promise<void>
    onClearConversation: () => Promise<boolean>
}

const MessageHeader = ({
    name,
    username,
    lastSeen,
    avtarImage,
    avatarFallback,
    profileUserId,
    blockedByCurrentUser,
    blockedCurrentUser,
    blockActionPending,
    onToggleBlock,
    onClearConversation,
}: MessageHeaderProps) => {
    const [clearDialogOpen, setClearDialogOpen] = useState(false)
    const [isClearing, setIsClearing] = useState(false)

    useEffect(() => {
        if (!clearDialogOpen) return
        const closeOnEscape = (event: KeyboardEvent) => {
            if (event.key === "Escape" && !isClearing) setClearDialogOpen(false)
        }
        window.addEventListener("keydown", closeOnEscape)
        return () => window.removeEventListener("keydown", closeOnEscape)
    }, [clearDialogOpen, isClearing])

    const confirmClearConversation = async () => {
        if (isClearing) return
        setIsClearing(true)
        try {
            if (await onClearConversation()) setClearDialogOpen(false)
        } finally {
            setIsClearing(false)
        }
    }

    const presenceText = blockedByCurrentUser
        ? "You blocked this account"
        : blockedCurrentUser
            ? "This account blocked you"
            : lastSeen
    const profileHref = getProfileHref(username)
    const avatar = (
        <Avatar className='h-8 w-8'>
            <AvatarImage src={avtarImage} />
            <AvatarFallback>{avatarFallback}</AvatarFallback>
        </Avatar>
    )
    const displayName = (
        <UserNameWithBadge
            userId={profileUserId}
            username={username}
            name={name}
            className="text-sm leading-tight text-foreground"
        />
    )

    return (
        <>
            <div className="head z-50 flex w-full items-center justify-between border-b border-border bg-background p-3 py-4">
                <div className="left flex items-center justify-start gap-3">
                    <Link href="/messages" aria-label="Back to messages">
                        <ChevronLeft className='h-6 w-6 text-muted-foreground transition-colors duration-300 hover:text-foreground' />
                    </Link>
                    <div className="flex items-center justify-start gap-3">
                        {profileHref
                            ? <Link href={profileHref} aria-label={`View ${name}'s profile`}>{avatar}</Link>
                            : avatar}
                        <div className="flex flex-col">
                            {profileHref
                                ? <Link href={profileHref} className="hover:underline">{displayName}</Link>
                                : displayName}
                            {username && (
                                profileHref
                                    ? <Link href={profileHref} className='text-xs text-muted-foreground hover:underline'>@{username}</Link>
                                    : <span className='text-xs text-muted-foreground'>@{username}</span>
                            )}
                        </div>
                        {presenceText ? (
                            <span className={blockedByCurrentUser || blockedCurrentUser
                                ? "ml-2 text-xs text-amber-400"
                                : "ml-2 text-xs text-muted-foreground"
                            }>
                                {presenceText}
                            </span>
                        ) : null}
                    </div>
                </div>
                <div className="right">
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <button
                                type="button"
                                aria-label="Conversation settings"
                                className="group flex h-8 w-8 items-center justify-center rounded-none border border-transparent outline-none transition-colors hover:border-border hover:bg-accent focus-visible:border-border"
                            >
                                <Ellipsis className="text-foreground/60 transition-colors group-hover:text-foreground" width={17} />
                            </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent
                            align="end"
                            className="w-48 rounded-none border border-border bg-popover text-popover-foreground"
                        >
                            {profileHref ? <DropdownMenuItem className="rounded-none p-0" asChild>
                                <Link
                                    href={profileHref}
                                    className="flex w-full items-center justify-between px-2 py-1.5"
                                >
                                    View profile
                                    <User className="size-4" />
                                </Link>
                            </DropdownMenuItem> : null}
                            <DropdownMenuItem className="justify-between rounded-none">
                                Mute
                                <BellOff className="size-4" />
                            </DropdownMenuItem>
                            <DropdownMenuSeparator className="bg-border" />
                            <DropdownMenuItem
                                variant={blockedByCurrentUser ? "default" : "destructive"}
                                disabled={blockActionPending}
                                onSelect={() => void onToggleBlock()}
                                className="justify-between rounded-none"
                            >
                                {blockedByCurrentUser ? "Unblock" : "Block"}
                                <Ban className="size-4" />
                            </DropdownMenuItem>
                            <DropdownMenuItem
                                onSelect={() => setClearDialogOpen(true)}
                                className="justify-between rounded-none"
                            >
                                Clear conversation
                                <MessageSquareOff className="size-4" />
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                </div>
            </div>

            {clearDialogOpen ? (
                <div
                    className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 p-4"
                    onMouseDown={(event) => {
                        if (event.target === event.currentTarget && !isClearing) {
                            setClearDialogOpen(false)
                        }
                    }}
                >
                    <div
                        role="alertdialog"
                        aria-modal="true"
                        aria-labelledby="clear-conversation-title"
                        aria-describedby="clear-conversation-description"
                        className="w-full max-w-sm rounded-none border border-neutral-800 bg-neutral-950 p-5 text-neutral-100 shadow-2xl"
                    >
                        <h2 id="clear-conversation-title" className="text-base font-semibold">
                            Clear conversation?
                        </h2>
                        <p id="clear-conversation-description" className="mt-2 text-sm text-neutral-400">
                            This removes the messages from your inbox only. The other person’s copy will remain.
                        </p>
                        <div className="mt-5 flex justify-end gap-2">
                            <button
                                type="button"
                                disabled={isClearing}
                                onClick={() => setClearDialogOpen(false)}
                                className="rounded-none border border-neutral-800 bg-neutral-900/50 px-3 py-2 text-sm text-neutral-200 hover:bg-neutral-900 disabled:opacity-50"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                disabled={isClearing}
                                onClick={() => void confirmClearConversation()}
                                className="rounded-none border border-neutral-700 bg-neutral-100 px-3 py-2 text-sm font-medium text-neutral-950 hover:bg-white disabled:cursor-not-allowed disabled:opacity-50"
                            >
                                {isClearing ? "Clearing…" : "Clear for me"}
                            </button>
                        </div>
                    </div>
                </div>
            ) : null}
        </>
    )
}

export default MessageHeader
