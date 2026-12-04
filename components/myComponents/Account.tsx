'use client'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { backend } from '@/lib/backend'
import Link from 'next/link'
import { getProfileHref } from '@/lib/profile'
import { useCurrentUser } from '@/hooks/useCurrentUser'
import UserNameWithBadge from './UserNameWithBadge'

const Account = () => {
    const user = useCurrentUser()
    const name = user?.name || user?.username || 'Account'
    const avatarPath = user?.avatar_url ?? user?.avatar
    const avatar = avatarPath
        ? backend.files.getURL(user, avatarPath)
        : undefined
    const profileHref = getProfileHref(user?.username || user?.userName)
    const content = (
        <>
            <Avatar className='h-8 w-8'>
                {avatar ? <AvatarImage src={avatar} alt={`${name}'s avatar`} /> : null}
                <AvatarFallback>{name.slice(0, 2).toUpperCase()}</AvatarFallback>
            </Avatar>
            <div className="hidden md:flex flex-col">
                <UserNameWithBadge userId={user?.id} username={user?.username || user?.userName} name={name} className="gap-1.5 text-sm text-foreground" />
                <span className='text-xs text-muted-foreground'>@{user?.username || user?.userName || 'account'}</span>
            </div>
        </>
    )
    const className = "flex justify-start items-center md:border border-border py-3 px-2 lg:px-3 gap-5 rounded-sm w-full hover:bg-muted transition-colors"

    return (
        profileHref
            ? <Link href={profileHref} aria-label="Open your profile" className={className}>{content}</Link>
            : <div className={className}>{content}</div>
    )
}

export default Account      