import type { Metadata } from "next"
import ProfilePage from '@/components/myComponents/ProfilePage'

const profileDescription = "View your Echo profile, posts, and connections."
const profileImage = {
  url: "/social.webp",
  width: 1424,
  height: 752,
  alt: "Echo - a minimalist space for thoughts, connections, and real-time conversation.",
}

export const metadata: Metadata = {
  title: { absolute: "Your Profile | Echo" },
  description: profileDescription,
  robots: { index: true, follow: true },
  openGraph: {
    type: "website",
    locale: "en_US",
    siteName: "Echo",
    title: "Your Profile | Echo",
    description: profileDescription,
    images: [profileImage],
  },
  twitter: {
    card: "summary_large_image",
    title: "Your Profile | Echo",
    description: profileDescription,
    images: [profileImage],
  },
}

const Profile = () => <ProfilePage />

export default Profile