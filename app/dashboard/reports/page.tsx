import ReportsTable from "@/components/dashboard/ReportsTable"
import { createSupabaseServerClient } from "@/lib/supabase-server"
import {
  getSafeErrorMessage,
  normalizePlatformReport,
  PLATFORM_REPORT_SELECT,
  SUPPORT_PAGE_SIZE,
  type PlatformReportItem,
} from "@/lib/support-dashboard"

export default async function ReportsPage() {
  const supabase = await createSupabaseServerClient()
  const { data, error } = await supabase
    .from("reports")
    .select(PLATFORM_REPORT_SELECT)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .range(0, SUPPORT_PAGE_SIZE - 1)

  if (error) {
    return (
      <section className="space-y-4">
        <PageHeading />
        <p role="alert" className="border border-neutral-800 bg-neutral-900/50 p-4 text-sm text-red-300">
          {getSafeErrorMessage(error, "Unable to load user reports.")}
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
          User reports returned an unexpected response.
        </p>
      </section>
    )
  }

  const normalized = rows.map(normalizePlatformReport)
  const reports = normalized.filter(
    (report): report is PlatformReportItem => report !== null
  )

  return (
    <section className="space-y-6">
      <PageHeading />
      <ReportsTable
        reports={reports}
        invalidRows={rows.length - reports.length}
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
        Moderation queue
      </p>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight text-neutral-100">
        User reports
      </h1>
      <p className="mt-2 text-sm text-neutral-400">
        Review report details, reporter accounts, and the reported post.
      </p>
    </div>
  )
}
