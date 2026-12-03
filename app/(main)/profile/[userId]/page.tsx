import type { Metadata } from "next"
import ProfilePage from '@/components/myComponents/ProfilePage'
import { ProfileSkeleton } from '@/components/ui/skeletons/ProfileSkeleton'
import { createSupabaseServerClient } from "@/lib/supabase-server"
import { Suspense } from 'react'

interface ProfileRouteProps {
  params: Promise<{ userId: string }>
}

const fallbackProfileMetadata: Metadata = {
  title: { absolute: "Profile | Echo" },
  description: "Explore public profiles and posts from the Echo community.",
  robots: { index: false, follow: false },
}

const profileImage = {
  url: "/social.webp",
  width: 1424,
  height: 752,
  alt: "Echo - a minimalist space for thoughts, connections, and real-time conversation.",
}

export async function generateMetadata({ params }: ProfileRouteProps): Promise<Metadata> {
  const { userId } = await params

  try {
    const supabase = await createSupabaseServerClient()
    const { data: profile, error } = await supabase
      .from("profiles")
      .select("full_name, username, bio")
      .eq("id", userId)
      .eq("account_privacy", "public")
      .maybeSingle()

    if (error) throw error
    if (!profile) return fallbackProfileMetadata

    const displayName = profile.full_name?.trim() || profile.username || "Echo user"
    const description = profile.bio?.trim().slice(0, 160)
      || `Explore ${displayName}'s public profile and posts on Echo.`
    const title = `${displayName} | Echo`

    return {
      title: { absolute: title },
      description,
      robots: { index: true, follow: true },
      openGraph: {
        type: "profile",
        locale: "en_US",
        siteName: "Echo",
        title,
        description,
        images: [profileImage],
      },
      twitter: {
        card: "summary_large_image",
        title,
        description,
        images: [profileImage],
      },
    }
  } catch (error) {
    console.error("Unable to load public profile metadata:", error)
    return fallbackProfileMetadata
  }
}

const ProfileRoute = async ({ params }: ProfileRouteProps) => {
  const { userId } = await params

  return (
    <Suspense fallback={<ProfileSkeleton />}>
      <ProfilePage profileUserId={userId} />
    </Suspense>
  )
}

export default ProfileRoute