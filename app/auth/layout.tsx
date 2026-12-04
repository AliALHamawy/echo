import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Sign In or Sign Up",
  description: "Join Echo to share ideas, follow people you care about, and take part in conversations.",
  robots: {
    index: true,
    follow: true,
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    siteName: "Echo",
    title: "Echo | Sign In or Sign Up",
    description: "Join Echo to share ideas, follow people you care about, and take part in conversations.",
    images: [{
      url: "/social.webp",
      width: 1424,
      height: 752,
      alt: "Echo - a minimalist space for thoughts, connections, and real-time conversation.",
    }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Echo | Sign In or Sign Up",
    description: "Join Echo to share ideas, follow people you care about, and take part in conversations.",
    images: [{
      url: "/social.webp",
      width: 1424,
      height: 752,
      alt: "Echo - a minimalist space for thoughts, connections, and real-time conversation.",
    }],
  },
}

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return children
}
