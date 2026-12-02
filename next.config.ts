import type { NextConfig } from "next";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseMediaPattern = supabaseUrl
  ? new URL("/storage/v1/object/public/media/**", supabaseUrl)
  : undefined;

const nextConfig: NextConfig = {
  images: {
    remotePatterns: supabaseMediaPattern ? [supabaseMediaPattern] : [],
    qualities: [70, 75],
  },
};

export default nextConfig;
