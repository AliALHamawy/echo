import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "@/app/globals.css";
import { SmoothCursor } from "@/components/ui/smooth-cursor";
import ThemeSync from "@/components/myComponents/ThemeSync";
import { StoreProvider } from "@/store/provider";
import Toaster from "@/components/myComponents/Toaster";
import { PwaInstallProvider } from "@/components/myComponents/PwaInstallProvider";
import { SITE_URL } from "@/lib/site-url";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Echo | Minimalist Social Feed",
    template: "Echo | %s",
  },
  description:
    "Echo is a quieter social space for sharing ideas, following people you care about, and having thoughtful conversations.",
  applicationName: "Echo",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Echo",
  },
  icons: {
    apple: "/apple-touch-icon.png",
  },
  verification: {
    google: "yguX-gtZmVQQVDdHjvByusOifCxVgIBqWeyHLpmKWLQ",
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

export const viewport: Viewport = {
  themeColor: "#000000",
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
          <PwaInstallProvider>{children}</PwaInstallProvider>
        </StoreProvider>
        <Toaster />
      </body>
    </html>
  );
}
