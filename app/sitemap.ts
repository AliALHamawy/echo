import type { MetadataRoute } from "next"
import { createSupabaseServerClient } from "@/lib/supabase-server"
import { SITE_URL } from "@/lib/site-url"

export const dynamic = "force-dynamic"

const staticRoutes = [
  { path: "/", changeFrequency: "daily", priority: 1 },
  { path: "/auth", changeFrequency: "yearly", priority: 0.8 },
  { path: "/messages", changeFrequency: "daily", priority: 0.6 },
  { path: "/notifications", changeFrequency: "daily", priority: 0.6 },
  { path: "/settings", changeFrequency: "yearly", priority: 0.6 },
  { path: "/terms", changeFrequency: "yearly", priority: 0.4 },
  { path: "/privacy", changeFrequency: "yearly", priority: 0.4 },
] as const

const maximumProfileUrls = 49_992
const profilePageSize = 1_000

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const lastModified = new Date()
  const staticEntries: MetadataRoute.Sitemap = staticRoutes.map((route) => ({
    url: new URL(route.path, SITE_URL).toString(),
    lastModified,
    changeFrequency: route.changeFrequency,
    priority: route.priority,
  }))

  try {
    const supabase = await createSupabaseServerClient()
    const profiles: { username: string }[] = []

    for (let offset = 0; offset < maximumProfileUrls; offset += profilePageSize) {
      const { data, error } = await supabase
        .from("profiles")
        .select("username")
        .eq("account_privacy", "public")
        .order("id")
        .range(offset, Math.min(offset + profilePageSize - 1, maximumProfileUrls - 1))

      if (error) throw error

      const page = (data ?? []).filter(
        (profile): profile is { username: string } =>
          typeof profile.username === "string" && profile.username.length > 0
      )
      profiles.push(...page)

      if (page.length < profilePageSize) break
    }

    return [
      ...staticEntries,
      ...profiles.map((profile) => ({
        url: new URL(`/profile/${encodeURIComponent(profile.username)}`, SITE_URL).toString(),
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
