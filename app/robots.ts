import type { MetadataRoute } from "next"

const configuredSiteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim()
const vercelUrl = process.env.VERCEL_URL?.trim()
const baseUrl = configuredSiteUrl || (vercelUrl ? `https://${vercelUrl}` : "http://localhost:3000")

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: ["/"],
      disallow: ["/api", "/dashboard"],
    },
    sitemap: new URL("/sitemap.xml", baseUrl).toString(),
  }
}
