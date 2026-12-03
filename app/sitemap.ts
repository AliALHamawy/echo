import type { MetadataRoute } from "next"
import { createSupabaseServerClient } from "@/lib/supabase-server"

const configuredSiteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim()
const vercelUrl = process.env.VERCEL_URL?.trim()
const baseUrl = configuredSiteUrl || (vercelUrl ? `https://${vercelUrl}` : "http://localhost:3000")

const staticRoutes = [
  { path: "/", changeFrequency: "daily", priority: 1 },
  { path: "/auth", changeFrequency: "yearly", priority: 0.8 },
  { path: "/messages", changeFrequency: "daily", priority: 0.6 },
  { path: "/notifications", changeFrequency: "daily", priority: 0.6 },
  { path: "/profile", changeFrequency: "weekly", priority: 0.7 },
  { path: "/settings", changeFrequency: "yearly", priority: 0.6 },
  { path: "/terms", changeFrequency: "yearly", priority: 0.4 },
  { path: "/privacy", changeFrequency: "yearly", priority: 0.4 },
] as const

const maximumProfileUrls = 49_992
const profilePageSize = 1_000

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const lastModified = new Date()
  const staticEntries: MetadataRoute.Sitemap = staticRoutes.map((route) => ({
    url: new URL(route.path, baseUrl).toString(),
    lastModified,
    changeFrequency: route.changeFrequency,
    priority: route.priority,
  }))

  try {
    const supabase = await createSupabaseServerClient()
    const profiles: { id: string }[] = []

    for (let offset = 0; offset < maximumProfileUrls; offset += profilePageSize) {
      const { data, error } = await supabase
        .from("profiles")
        .select("id")
        .eq("account_privacy", "public")
        .order("id")
        .range(offset, Math.min(offset + profilePageSize - 1, maximumProfileUrls - 1))

      if (error) throw error

      const page = (data ?? []).filter(
        (profile): profile is { id: string } =>
          typeof profile.id === "string" && profile.id.length > 0
      )
      profiles.push(...page)

      if (page.length < profilePageSize) break
    }

    return [
      ...staticEntries,
      ...profiles.map((profile) => ({
        url: new URL(`/profile/${encodeURIComponent(profile.id)}`, baseUrl).toString(),
        lastModified,
        changeFrequency: "weekly" as const,
        priority: 0.7,
      })),
    ]
  } catch (error) {
    console.error("Unable to load public profiles for sitemap:", error)
    return staticEntries
  }
}
