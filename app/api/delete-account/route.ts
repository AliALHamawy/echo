import { createClient } from "@supabase/supabase-js"
import { createSupabaseServerClient } from "@/lib/supabase-server"
import { NextResponse } from "next/server"

export const runtime = "nodejs"

export async function POST() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY

  if (!url) {
    return NextResponse.json(
      { error: "Account deletion requires NEXT_PUBLIC_SUPABASE_URL in the server environment." },
      { status: 500 }
    )
  }

  if (!serviceRoleKey) {
    return NextResponse.json(
      { error: "Account deletion requires the server-only SUPABASE_SERVICE_ROLE_KEY environment variable." },
      { status: 500 }
    )
  }

  const supabase = await createSupabaseServerClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: "You must be signed in." }, { status: 401 })
  }

  const admin = createClient(url, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })

  const bucket = admin.storage.from("media")
  const folders = [user.id]
  const paths: string[] = []

  while (folders.length > 0) {
    const folder = folders.pop()
    if (!folder) continue

    let offset = 0
    while (true) {
      const { data, error } = await bucket.list(folder, {
        limit: 1000,
        offset,
        sortBy: { column: "name", order: "asc" },
      })

      if (error) {
        console.error("Account media listing failed:", error)
        return NextResponse.json(
          { error: "Unable to remove your uploaded files. Your account was not deleted." },
          { status: 500 }
        )
      }

      const entries = data ?? []
      for (const entry of entries) {
        const path = `${folder}/${entry.name}`
        if (entry.id === null) {
          folders.push(path)
        } else {
          paths.push(path)
        }
      }

      if (entries.length < 1000) break
      offset += entries.length
    }
  }

  for (let index = 0; index < paths.length; index += 1000) {
    const { error } = await bucket.remove(paths.slice(index, index + 1000))
    if (error) {
      console.error("Account media deletion failed:", error)
      return NextResponse.json(
        { error: "Unable to remove your uploaded files. Your account was not deleted." },
        { status: 500 }
      )
    }
  }

  const { error } = await admin.auth.admin.deleteUser(user.id)

  if (error) {
    console.error("Account deletion failed:", error)
    return NextResponse.json(
      { error: error.message || "Unable to delete your account." },
      { status: 500 }
    )
  }

  await supabase.auth.signOut()

  return NextResponse.json({ success: true })
}
