import type { Metadata } from "next"

const description = "Keep up with your Echo conversations and messages."
const image = {
  url: "/social.webp",
  width: 1424,
  height: 752,
  alt: "Echo - a minimalist space for thoughts, connections, and real-time conversation.",
}

export const metadata: Metadata = {
  title: { absolute: "Messages | Echo" },
  description,
  robots: { index: true, follow: true },
  openGraph: {
    type: "website",
    locale: "en_US",
    siteName: "Echo",
    title: "Messages | Echo",
    description,
    images: [image],
  },
  twitter: {
    card: "summary_large_image",
    title: "Messages | Echo",
    description,
    images: [image],
  },
}

export default function MessagesLayout({ children }: { children: React.ReactNode }) {
  return children
}
