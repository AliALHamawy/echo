import type { Metadata } from "next"

const description = "See mentions, replies, and other recent activity from your Echo community."
const image = {
  url: "/social.webp",
  width: 1424,
  height: 752,
  alt: "Echo - a minimalist space for thoughts, connections, and real-time conversation.",
}

export const metadata: Metadata = {
  title: { absolute: "Echo | Notifications" },
  description,
  robots: { index: true, follow: true },
  openGraph: {
    type: "website",
    locale: "en_US",
    siteName: "Echo",
    title: "Echo | Notifications",
    description,
    images: [image],
  },
  twitter: {
    card: "summary_large_image",
    title: "Echo | Notifications",
    description,
    images: [image],
  },
}

export default function NotificationsLayout({ children }: { children: React.ReactNode }) {
  return children
}
