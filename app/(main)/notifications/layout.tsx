import type { Metadata } from "next"

const description = "See mentions, replies, and other recent activity from your Echo community."
const image = {
  url: "/social.webp",
  width: 1424,
  height: 752,
  alt: "Echo - a minimalist space for thoughts, connections, and real-time conversation.",
}

export const metadata: Metadata = {
  title: { absolute: "Notifications | Echo" },
  description,
  robots: { index: true, follow: true },
  openGraph: {
    type: "website",
    locale: "en_US",
    siteName: "Echo",
    title: "Notifications | Echo",
    description,
    images: [image],
  },
  twitter: {
    card: "summary_large_image",
    title: "Notifications | Echo",
    description,
    images: [image],
  },
}

export default function NotificationsLayout({ children }: { children: React.ReactNode }) {
  return children
}
