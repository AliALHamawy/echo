import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "@/app/globals.css";
import { SmoothCursor } from "@/components/ui/smooth-cursor";
import ThemeSync from "@/components/myComponents/ThemeSync";
import { StoreProvider } from "@/store/provider";
import Toaster from "@/components/myComponents/Toaster";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const configuredSiteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim();
const vercelUrl = process.env.VERCEL_URL?.trim();
const siteUrl =
  configuredSiteUrl ||
  (vercelUrl ? `https://${vercelUrl}` : "http://localhost:3000");

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Echo",
    template: "%s | Echo",
  },
  description:
    "Echo is a quieter social space for sharing ideas, following people you care about, and having thoughtful conversations.",
  applicationName: "Echo",
  verification: {
    google: "Vos0MPgzE49VM1cxEUkHLWTvTJjQArX4VQMBoUr0AKU",
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    siteName: "Echo",
    title: "Echo | A quieter social space",
    description:
      "Share ideas, follow people you care about, and have thoughtful conversations on Echo.",
    images: [
      {
        url: "/social.webp",
        width: 1424,
        height: 752,
        alt: "Echo - a minimalist space for thoughts, connections, and real-time conversation.",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Echo | A quieter social space",
    description:
      "Share ideas, follow people you care about, and have thoughtful conversations on Echo.",
    images: [
      {
        url: "/social.webp",
        width: 1424,
        height: 752,
        alt: "Echo - a minimalist space for thoughts, connections, and real-time conversation.",
      },
    ],
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased dark`}
    >
      <body className="min-h-full flex flex-col">
        <SmoothCursor />
        <ThemeSync />
        <StoreProvider>
          {children}
        </StoreProvider>
        <Toaster />
      </body>
    </html>
  );
}
