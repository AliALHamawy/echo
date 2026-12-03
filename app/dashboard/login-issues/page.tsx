import LoginIssuesTable from "@/components/dashboard/LoginIssuesTable"
import { createSupabaseServerClient } from "@/lib/supabase-server"
import {
  getSafeErrorMessage,
  normalizeLoginIssue,
  SUPPORT_PAGE_SIZE,
  type LoginIssueItem,
} from "@/lib/support-dashboard"

export default async function LoginIssuesPage() {
  const supabase = await createSupabaseServerClient()
  const { data, error } = await supabase
    .from("login_issue_reports")
    .select("id, full_name, username, email, reason, message, status, created_at")
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .range(0, SUPPORT_PAGE_SIZE - 1)

  if (error) {
    return (
      <section className="space-y-4">
        <PageHeading />
        <p role="alert" className="border border-neutral-800 bg-neutral-900/50 p-4 text-sm text-red-300">
          {getSafeErrorMessage(error, "Unable to load sign-in issue requests.")}
        </p>
      </section>
    )
  }

  const rows: unknown = data
  if (!Array.isArray(rows)) {
    return (
      <section className="space-y-4">
        <PageHeading />
        <p role="alert" className="border border-neutral-800 bg-neutral-900/50 p-4 text-sm text-red-300">
          Sign-in issue requests returned an unexpected response.
        </p>
      </section>
    )
  }

  const normalized = rows.map(normalizeLoginIssue)
  const issues = normalized.filter(
    (issue): issue is LoginIssueItem => issue !== null
  )

  return (
    <section className="space-y-6">
      <PageHeading />
      <LoginIssuesTable
        issues={issues}
        invalidRows={rows.length - issues.length}
        initialOffset={rows.length}
        hasMore={rows.length === SUPPORT_PAGE_SIZE}
      />
    </section>
  )
}

function PageHeading() {
  return (
    <div>
      <p className="text-xs font-medium uppercase tracking-[0.18em] text-neutral-500">
        Support queue
      </p>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight text-neutral-100">
        Sign-in issues
      </h1>
      <p className="mt-2 text-sm text-neutral-400">
        Review requests from people who cannot access their accounts.
      </p>
    </div>
  )
}
