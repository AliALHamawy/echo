import type { Metadata } from "next"

const description = "Manage your Echo account, privacy, appearance, and notification preferences."
const image = {
  url: "/social.webp",
  width: 1424,
  height: 752,
  alt: "Echo - a minimalist space for thoughts, connections, and real-time conversation.",
}

export const metadata: Metadata = {
  title: { absolute: "Echo | Settings" },
  description,
  robots: { index: true, follow: true },
  openGraph: {
    type: "website",
    locale: "en_US",
    siteName: "Echo",
    title: "Echo | Settings",
    description,
    images: [image],
  },
  twitter: {
    card: "summary_large_image",
    title: "Echo | Settings",
    description,
    images: [image],
  },
}

export default function SettingsLayout({ children }: { children: React.ReactNode }) {
  return children
}
