"use client";
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Ban, Calendar, Copy, LogOut, MoreHorizontal, Plus } from 'lucide-react'
import { backend, type BackendRecord } from '@/lib/backend'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import QuickPost from '@/components/myComponents/QuickPost'
import MyCard from '@/components/myComponents/MyCard'
import { getErrorMessage, sortPostsPinnedFirst, toPost, type Post } from '@/lib/posts'
import { blockUser, fetchUserBlockStatuses, unblockUser, type UserBlockStatus } from '@/lib/messages'
import Link from 'next/link'
import Image from 'next/image'
import { useCallback, useEffect, useState } from 'react'
import { ProfilePostsSkeleton, ProfileSkeleton } from '@/components/ui/skeletons/ProfileSkeleton'
import { useDelayedLoading } from '@/lib/loading'
import { createSupabaseBrowserClient } from '@/lib/supabase'
import { toast } from '@/lib/toast'
import { getProfileHref } from '@/lib/profile'
import { useIsMobile } from '@/hooks/use-mobile'
import { cn } from '@/lib/utils'
import { useRouter } from 'next/navigation'
import UserNameWithBadge from './UserNameWithBadge'

interface ProfilePageProps {
  profileUserId?: string
}

const ProfilePage = ({ profileUserId }: ProfilePageProps) => {
  const router = useRouter()
  const [isComposerOpen, setIsComposerOpen] = useState(false)
  const [mobileViewport, setMobileViewport] = useState<{ top: number; height: number } | null>(null)
  const isMobile = useIsMobile()
  const [isFollowing, setIsFollowing] = useState(false)
  const [isFollowRequested, setIsFollowRequested] = useState(false)
  const [posts, setPosts] = useState<Post[]>([])
  const [isPostsLoading, setIsPostsLoading] = useState(true)
  const currentUser = backend.authStore.record
  const [followerCount, setFollowerCount] = useState(0)
  const [followingCount, setFollowingCount] = useState(0)
  const [isFollowBusy, setIsFollowBusy] = useState(false)
  const [blockStatus, setBlockStatus] = useState<UserBlockStatus>({
    blockedByCurrentUser: false,
    blockedCurrentUser: false,
  })
  const [isBlockStatusLoading, setIsBlockStatusLoading] = useState(false)
  const [isBlockBusy, setIsBlockBusy] = useState(false)
  const [profileUser, setProfileUser] = useState<BackendRecord | null>(null)
  const isOwnProfile = !profileUserId || profileUserId === currentUser?.id
  const [loadedProfileId, setLoadedProfileId] = useState<string | null>(null)
  const isProfileLoading = Boolean(profileUserId && !isOwnProfile && loadedProfileId !== profileUserId)
  const showProfileSkeleton = useDelayedLoading(isProfileLoading)
  const showPostsSkeleton = useDelayedLoading(isPostsLoading)
  const user = isOwnProfile ? currentUser : profileUser
  const userId = user?.id

  useEffect(() => {
    let cancelled = false

    const loadBlockStatus = async () => {
      if (isOwnProfile || !currentUser?.id || !userId) {
        setBlockStatus({ blockedByCurrentUser: false, blockedCurrentUser: false })
        setIsBlockStatusLoading(false)
        return
      }

      setBlockStatus({ blockedByCurrentUser: false, blockedCurrentUser: false })
      setIsBlockStatusLoading(true)
      try {
        const statuses = await fetchUserBlockStatuses(currentUser.id)
        if (!cancelled) {
          setBlockStatus(statuses.get(userId) ?? {
            blockedByCurrentUser: false,
            blockedCurrentUser: false,
          })
        }
      } catch (error) {
        if (!cancelled) {
          console.error('Unable to load profile block status:', error)
          toast.error('Unable to load block status', getErrorMessage(error, 'Please try again.'))
        }
      } finally {
        if (!cancelled) setIsBlockStatusLoading(false)
      }
    }

    void loadBlockStatus()
    return () => {
      cancelled = true
    }
  }, [currentUser?.id, isOwnProfile, userId])

  useEffect(() => {
    if (!isComposerOpen || !isMobile) return

    const viewport = window.visualViewport
    const updateViewport = () => {
      setMobileViewport({
        top: viewport?.offsetTop ?? 0,
        height: viewport?.height ?? window.innerHeight,
      })
    }

    updateViewport()
    viewport?.addEventListener('resize', updateViewport)
    viewport?.addEventListener('scroll', updateViewport)
    window.addEventListener('resize', updateViewport)

    return () => {
      viewport?.removeEventListener('resize', updateViewport)
      viewport?.removeEventListener('scroll', updateViewport)
      window.removeEventListener('resize', updateViewport)
    }
  }, [isComposerOpen, isMobile])

  useEffect(() => {
    if (!userId) return

    const loadFollowData = async () => {
      try {
        const [followers, following] = await Promise.all([
          backend.collection('follows').getList(1, 1, { filter: `following = "${userId}"`, requestKey: null }),
          backend.collection('follows').getList(1, 1, { filter: `follower = "${userId}"`, requestKey: null }),
        ])

        setFollowerCount(followers.totalItems)
        setFollowingCount(following.totalItems)

        if (!isOwnProfile && currentUser?.id) {
          const client = createSupabaseBrowserClient()
          const [{ data: relationship, error: followError }, { data: request, error: requestError }] = await Promise.all([
            client.from('follows').select('id').eq('follower_id', currentUser.id).eq('following_id', userId).maybeSingle(),
            client.from('follow_requests').select('id').eq('requester_id', currentUser.id).eq('target_id', userId).eq('status', 'pending').maybeSingle(),
          ])
          if (followError) throw followError
          if (requestError) throw requestError
          setIsFollowing(Boolean(relationship))
          setIsFollowRequested(Boolean(request))
        } else {
          setIsFollowing(false)
          setIsFollowRequested(false)
        }
      } catch {
        setFollowerCount(0)
        setFollowingCount(0)
      }
    }

    void loadFollowData()
  }, [currentUser?.id, isOwnProfile, userId])

  useEffect(() => {
    if (!profileUserId || profileUserId === currentUser?.id) return

    let cancelled = false

    const loadProfileUser = async () => {
      try {
        let record: BackendRecord
        try {
          record = await backend.collection('users').getOne(profileUserId, { requestKey: null })
        } catch {
          const username = profileUserId.replace(/\\/g, "\\\\").replace(/"/g, '\\"')
          record = await backend.collection('users').getFirstListItem(`username = "${username}"`, { requestKey: null })
        }
        if (!cancelled) setProfileUser(record)
      } catch {
        if (!cancelled) setProfileUser(null)
      } finally {
        if (!cancelled) setLoadedProfileId(profileUserId)
      }
    }

    void loadProfileUser()

    return () => {
      cancelled = true
    }
  }, [currentUser?.id, profileUserId])

  const name = user?.name || user?.username || user?.email || "Your account"
  const username = user?.username || user?.userName || "account"
  const profileHref = getProfileHref(user?.username || user?.userName)
  const avatarPath = user?.avatar_url ?? user?.avatar
  const avatar = avatarPath
    ? backend.files.getURL(user, avatarPath)
    : undefined
  const cover = user?.cover
    ? backend.files.getURL(user, user.cover)
    : undefined
  const bio = user?.bio || "Welcome to your Echo profile. Share what is on your mind and stay connected with your conversations."
  const joinedDate = user?.created
    ? new Intl.DateTimeFormat("en", { month: "long", year: "numeric" }).format(new Date(user.created))
    : "Recently"
  const initials = name.slice(0, 2).toUpperCase()

  const handleFollowToggle = async () => {
    if (!currentUser?.id || !profileUserId || isFollowBusy) return

    setIsFollowBusy(true)
    try {
      const client = createSupabaseBrowserClient()
      if (isFollowing) {
        const { error } = await client
          .from('follows')
          .delete()
          .eq('follower_id', currentUser.id)
          .eq('following_id', profileUserId)
        if (error) throw error
        setIsFollowing(false)
        setFollowerCount((count) => Math.max(0, count - 1))
      } else if (isFollowRequested) {
        const { error } = await client
          .from('follow_requests')
          .delete()
          .eq('requester_id', currentUser.id)
          .eq('target_id', profileUserId)
          .eq('status', 'pending')
        if (error) throw error
        setIsFollowRequested(false)
      } else {
        const requiresApproval = profileUser?.follow_requests === 'approval'
          || profileUser?.follow_requests === 'requires_approval'
        if (requiresApproval) {
          const { error } = await client
            .from('follow_requests')
            .insert({ requester_id: currentUser.id, target_id: profileUserId })
          if (error) throw error
          setIsFollowRequested(true)
        } else {
          await backend.collection('follows').create({ follower: currentUser.id, following: profileUserId })
          setIsFollowing(true)
          setFollowerCount((count) => count + 1)
        }
      }
    } catch (error) {
      toast.error("Unable to update follow", error instanceof Error ? error.message : "Please try again.")
    } finally {
      setIsFollowBusy(false)
    }
  }

  const handleShareAccount = async () => {
    if (!profileHref) {
      toast.error('Unable to copy profile link', 'This account does not have a username yet.')
      return
    }

    try {
      await navigator.clipboard.writeText(
        `${window.location.origin}${profileHref}`
      )
      toast.success('Profile link copied', 'You can now share this account.')
    } catch (error) {
      console.error('Unable to copy profile link:', error)
      toast.error('Unable to copy profile link', getErrorMessage(error, 'Please try again.'))
    }
  }

  const handleBlockToggle = async () => {
    if (!currentUser?.id || !userId || isBlockBusy) return

    const shouldBlock = !blockStatus.blockedByCurrentUser
    setIsBlockBusy(true)
    try {
      if (shouldBlock) {
        await blockUser(currentUser.id, userId)
      } else {
        await unblockUser(currentUser.id, userId)
      }
      setBlockStatus((status) => ({ ...status, blockedByCurrentUser: shouldBlock }))
      toast.success(
        shouldBlock ? 'Account blocked' : 'Account unblocked',
        shouldBlock ? 'You will no longer receive messages from this account.' : 'This account is unblocked.'
      )
    } catch (error) {
      console.error('Unable to update profile block status:', error)
      toast.error(
        shouldBlock ? 'Unable to block account' : 'Unable to unblock account',
        getErrorMessage(error, 'Please try again.')
      )
    } finally {
      setIsBlockBusy(false)
    }
  }

  const handleSignOut = () => {
    backend.authStore.clear()
    router.replace('/auth')
  }

  const loadPosts = useCallback(async () => {
    if (!userId) return
    try {
      const records = await backend.collection('posts').getFullList({
        filter: `author = "${userId}"`,
        sort: '-created',
        expand: 'author',
        requestKey: null,
      })
      setPosts(sortPostsPinnedFirst(records.map(toPost)))
    } finally {
      setIsPostsLoading(false)
    }
  }, [userId])

  useEffect(() => {
    const fetchPosts = async () => {
      await loadPosts()
    }

    void fetchPosts()
  }, [loadPosts])

  return (
    showProfileSkeleton ? <ProfileSkeleton /> :
    <div className="w-full bg-background text-foreground min-h-screen pb-20 md:pb-0">
      <div className="relative h-40 sm:h-52 w-full overflow-hidden bg-muted border-b border-border">
        {cover && (
          <Image
            src={cover}
            alt={`${name}'s cover photo`}
            fill
            sizes="(max-width: 768px) 100vw, 50vw"
            quality={70}
            loading="eager"
            className="object-cover"
          />
        )}
      </div>

      <div className="px-4 pb-4">
        <div className="flex justify-between items-end relative -mt-12 sm:-mt-16 mb-4">
          <div className="relative">
            <Avatar className="w-24 h-24 sm:w-32 sm:h-32 rounded-full border-4 border-background bg-muted">
              {avatar ? <AvatarImage src={avatar} alt={`${name}'s avatar`} className="object-cover" /> : null}
              <AvatarFallback className="text-2xl font-bold">{initials}</AvatarFallback>
            </Avatar>
          </div>

          <div className="flex items-center gap-2">
            {isOwnProfile && (
              <>
                <Button
                  variant="secondary"
                  asChild
                  className="px-5 h-9 text-xs font-semibold border-0 rounded-none"
                >
                  <Link href="/profile/edit">
                    Edit profile
                  </Link>
                </Button>

                <Button
                  variant="secondary"
                  onClick={() => setIsComposerOpen(true)}
                  className="px-5 h-9 text-xs font-semibold border-0 rounded-none bg-foreground text-background hover:bg-foreground/90 hover:text-background/90 transition-colors"
                >
                  <Plus className="w-3.5 h-3.5 mr-1.5" />
                  Add post
                </Button>
              </>
            )}
            {!isOwnProfile && (
              <>
                <Button
                  type="button"
                  onClick={() => void handleFollowToggle()}
                  disabled={isFollowBusy}
                  variant={isFollowing ? "secondary" : "default"}
                  className="h-9 px-5 text-xs font-semibold rounded-none border-0 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isFollowing ? "Following" : isFollowRequested ? "Request sent" : "Follow"}
                </Button>
                <Button
                  asChild
                  variant="secondary"
                  className="h-9 px-5 text-xs font-semibold rounded-none"
                >
                  <Link href={`/messages/singleMessage?userId=${encodeURIComponent(userId ?? profileUserId ?? "")}`}>
                    Message
                  </Link>
                </Button>
              </>
            )}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Profile actions"
                  className="w-9 h-9 text-muted-foreground hover:text-foreground rounded-none"
                >
                  <MoreHorizontal className="w-4 h-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48 rounded-none">
                <DropdownMenuItem
                  onSelect={() => void handleShareAccount()}
                  className="justify-between rounded-none"
                >
                  Share account
                  <Copy className="size-4" />
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                {isOwnProfile ? (
                  <DropdownMenuItem
                    onSelect={handleSignOut}
                    className="justify-between rounded-none"
                  >
                    Log out
                    <LogOut className="size-4" />
                  </DropdownMenuItem>
                ) : (
                  <DropdownMenuItem
                    onSelect={() => void handleBlockToggle()}
                    disabled={isBlockStatusLoading || isBlockBusy || !currentUser?.id || !userId}
                    variant={blockStatus.blockedByCurrentUser ? 'default' : 'destructive'}
                    className="justify-between rounded-none"
                  >
                    {blockStatus.blockedByCurrentUser ? 'Unblock account' : 'Block account'}
                    <Ban className="size-4" />
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        <div className="flex flex-col gap-3">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-foreground">
              <UserNameWithBadge userId={userId} username={username} name={name} />
            </h1>
            <span className="text-sm text-muted-foreground">@{username}</span>
          </div>

          <p className="text-sm text-foreground max-w-xl leading-relaxed">
            {bio}
          </p>

          <div className="flex items-center gap-4 text-xs text-muted-foreground">
            <div className="flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5" />
              <span>Joined {joinedDate}</span>
            </div>
          </div>

          <div className="flex items-center gap-5 text-sm pt-1">
            <div className="flex items-center gap-1.5">
              <span className="font-bold text-foreground">{posts.length}</span>
              <span className="text-xs text-muted-foreground">Posts</span>
            </div>
            {userId && profileHref ? (
              <Link
                href={`${profileHref}/connections?tab=followers`}
                className="flex items-center gap-1.5 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="font-bold text-foreground">{followerCount}</span>
                <span className="text-xs text-muted-foreground">Followers</span>
              </Link>
            ) : (
              <div className="flex items-center gap-1.5">
                <span className="font-bold text-foreground">{followerCount}</span>
                <span className="text-xs text-muted-foreground">Followers</span>
              </div>
            )}
            {userId && profileHref ? (
              <Link
                href={`${profileHref}/connections?tab=following`}
                className="flex items-center gap-1.5 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="font-bold text-foreground">{followingCount}</span>
                <span className="text-xs text-muted-foreground">Following</span>
              </Link>
            ) : (
              <div className="flex items-center gap-1.5">
                <span className="font-bold text-foreground">{followingCount}</span>
                <span className="text-xs text-muted-foreground">Following</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {isOwnProfile && (
        <Sheet open={isComposerOpen} onOpenChange={setIsComposerOpen}>
          <SheetContent
            side="bottom"
            className={cn(
              "mx-auto w-full max-w-2xl border-x border-border p-4 sm:p-6",
              isMobile && "data-[side=bottom]:bottom-auto data-[side=bottom]:-translate-y-1/2 overflow-y-auto"
            )}
            style={isMobile && mobileViewport
              ? {
                  top: `${mobileViewport.top + mobileViewport.height / 2}px`,
                  maxHeight: `${Math.max(0, mobileViewport.height - 24)}px`,
                }
              : undefined}
          >
            <SheetHeader className="px-0 pt-0">
              <SheetTitle>Create a post</SheetTitle>
              <SheetDescription>Share what is on your mind with your Echo community.</SheetDescription>
            </SheetHeader>
            <QuickPost onPostCreated={() => {
              setIsComposerOpen(false)
              void loadPosts()
            }} />
          </SheetContent>
        </Sheet>
      )}

      <div className="flex flex-col border-t border-border">
        {showPostsSkeleton ? <ProfilePostsSkeleton /> : posts.map((post) => (
          <MyCard key={post.id} post={post} onPostChanged={() => void loadPosts()} />
        ))}
      </div>
    </div>
  )
}

export default ProfilePage
