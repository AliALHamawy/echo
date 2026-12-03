import type { Metadata } from "next"
import Link from "next/link"
import { notFound, redirect } from "next/navigation"
import Logo from "@/components/myComponents/Logo"
import { createSupabaseServerClient } from "@/lib/supabase-server"
import { getSafeErrorMessage } from "@/lib/support-dashboard"

export const metadata: Metadata = {
  title: {
    default: "Support dashboard",
    template: "%s | Echo support",
  },
  robots: {
    index: false,
    follow: false,
    googleBot: {
      index: false,
      follow: false,
      noimageindex: true,
      nosnippet: true,
    },
  },
}

export default async function SupportDashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const supabase = await createSupabaseServerClient()
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()

  if (authError) {
    throw new Error(getSafeErrorMessage(authError, "Unable to verify dashboard access."))
  }
  if (!user) redirect("/auth")

  const { data: membership, error: membershipError } = await supabase
    .from("support_admins")
    .select("user_id")
    .eq("user_id", user.id)
    .maybeSingle()

  if (membershipError) {
    throw new Error(
      getSafeErrorMessage(membershipError, "Unable to verify dashboard access.")
    )
  }
  if (!membership) notFound()

  return (
    <div className="min-h-dvh bg-neutral-950 text-neutral-100">
      <header className="border-b border-neutral-800">
        <div className="mx-auto flex max-w-7xl flex-col gap-5 px-4 py-5 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center justify-between gap-6">
            <Logo myClassName="!flex" />
            <div className="border-l border-neutral-800 pl-4">
              <p className="text-xs font-medium uppercase tracking-[0.18em] text-neutral-400">
                Support dashboard
              </p>
            </div>
          </div>
          <nav aria-label="Support dashboard" className="flex flex-wrap gap-2">
            <Link
              href="/dashboard/login-issues"
              className="rounded-none border border-neutral-800 px-3 py-2 text-sm text-neutral-300 hover:bg-neutral-900/50 hover:text-neutral-100"
            >
              Sign-in issues
            </Link>
            <Link
              href="/dashboard/reports"
              className="rounded-none border border-neutral-800 px-3 py-2 text-sm text-neutral-300 hover:bg-neutral-900/50 hover:text-neutral-100"
            >
              User reports
            </Link>
          </nav>
        </div>
      </header>
      <main className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:py-10">
        {children}
      </main>
    </div>
  )
}
