import { redirect } from "next/navigation"
import { createSupabaseServerClient } from "@/lib/supabase-server"
import { getProfileHref } from "@/lib/profile"

export default async function ProfileRedirect() {
  const supabase = await createSupabaseServerClient()
  const { data: { user }, error: userError } = await supabase.auth.getUser()
  if (userError) throw userError
  if (!user) redirect("/auth")

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("username")
    .eq("id", user.id)
    .maybeSingle()
  if (profileError) throw profileError

  redirect(getProfileHref(profile?.username) ?? "/profile/edit")
}