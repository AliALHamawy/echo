import type { NextConfig } from "next";
import withSerwistInit from "@serwist/next";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseMediaPattern = supabaseUrl
  ? new URL("/storage/v1/object/public/media/**", supabaseUrl)
  : undefined;

const nextConfig: NextConfig = {
  turbopack: {},
  images: {
    remotePatterns: supabaseMediaPattern ? [supabaseMediaPattern] : [],
    qualities: [70, 75],
  },
};

const withSerwist = withSerwistInit({
  swSrc: "app/sw.ts",
  swDest: "public/sw.js",
  disable: process.env.NODE_ENV === "development",
});

export default withSerwist(nextConfig);