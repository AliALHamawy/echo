"use client"

import { useState } from "react"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { createSupabaseBrowserClient } from "@/lib/supabase"
import {
  formatSupportDate,
  getSafeErrorMessage,
  normalizePlatformReport,
  PLATFORM_REPORT_SELECT,
  SUPPORT_PAGE_SIZE,
  type PlatformReportItem,
  type PlatformReportStatus,
} from "@/lib/support-dashboard"
import { toast } from "@/lib/toast"
import UserNameWithBadge from "@/components/myComponents/UserNameWithBadge"

const STATUSES: PlatformReportStatus[] = ["open", "reviewed", "resolved"]

function isPlatformReportStatus(value: string): value is PlatformReportStatus {
  return value === "open" || value === "reviewed" || value === "resolved"
}

function initials(name: string | null, username: string | null) {
  const value = name?.trim() || username?.replace(/^@/, "").trim()
  return value ? value.slice(0, 2).toUpperCase() : "?"
}

export default function ReportsTable({
  reports: initialReports,
  invalidRows,
  initialOffset,
  hasMore: hasMoreInitially,
}: {
  reports: PlatformReportItem[]
  invalidRows: number
  initialOffset: number
  hasMore: boolean
}) {
  const [reports, setReports] = useState(initialReports)
  const [invalidRowCount, setInvalidRowCount] = useState(invalidRows)
  const [offset, setOffset] = useState(initialOffset)
  const [hasMore, setHasMore] = useState(hasMoreInitially)
  const [pendingId, setPendingId] = useState<string | null>(null)
  const [isLoadingMore, setIsLoadingMore] = useState(false)
  const [errorMessage, setErrorMessage] = useState("")

  const updateStatus = async (id: string, status: PlatformReportStatus) => {
    setPendingId(id)
    setErrorMessage("")

    try {
      const { data, error } = await createSupabaseBrowserClient()
        .from("reports")
        .update({ status })
        .eq("id", id)
        .select("id")
        .maybeSingle()

      if (error) throw error
      if (!data) throw new Error("The report was not updated.")

      setReports((current) =>
        current.map((report) => (report.id === id ? { ...report, status } : report))
      )
      toast.success("Report updated", `Marked as ${status}.`)
    } catch (error) {
      const message = getSafeErrorMessage(error, "Unable to update this report.")
      setErrorMessage(message)
      toast.error("Update failed", message)
    } finally {
      setPendingId(null)
    }
  }

  const loadMore = async () => {
    if (isLoadingMore || !hasMore) return

    setIsLoadingMore(true)
    setErrorMessage("")

    try {
      const { data, error } = await createSupabaseBrowserClient()
        .from("reports")
        .select(PLATFORM_REPORT_SELECT)
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .range(offset, offset + SUPPORT_PAGE_SIZE - 1)

      if (error) throw error

      const rows: unknown = data
      if (!Array.isArray(rows)) {
        throw new Error("User reports returned an unexpected response.")
      }

      const normalized = rows.map(normalizePlatformReport)
      const nextReports = normalized.filter(
        (report): report is PlatformReportItem => report !== null
      )

      setReports((current) => [...current, ...nextReports])
      setInvalidRowCount((current) => current + rows.length - nextReports.length)
      setOffset((current) => current + rows.length)
      setHasMore(rows.length === SUPPORT_PAGE_SIZE)
    } catch (error) {
      const message = getSafeErrorMessage(error, "Unable to load more user reports.")
      setErrorMessage(message)
      toast.error("Could not load reports", message)
    } finally {
      setIsLoadingMore(false)
    }
  }

  return (
    <section className="space-y-4">
      {errorMessage ? (
        <p role="alert" className="border border-neutral-800 bg-neutral-900/50 p-3 text-sm text-red-300">
          {errorMessage}
        </p>
      ) : null}
      {invalidRowCount > 0 ? (
        <p role="alert" className="border border-neutral-800 bg-neutral-900/50 p-3 text-sm text-amber-200">
          {invalidRowCount} report{invalidRowCount === 1 ? "" : "s"} could not be displayed because its data was incomplete.
        </p>
      ) : null}

      <div className="overflow-x-auto border border-neutral-800">
        <table className="w-full min-w-[1000px] border-collapse text-left text-sm">
          <thead className="bg-neutral-900/50 text-xs uppercase tracking-wide text-neutral-400">
            <tr>
              <th scope="col" className="border-b border-neutral-800 p-3">Reporter</th>
              <th scope="col" className="border-b border-neutral-800 p-3">Report</th>
              <th scope="col" className="border-b border-neutral-800 p-3">Reported post</th>
              <th scope="col" className="border-b border-neutral-800 p-3">Submitted</th>
              <th scope="col" className="border-b border-neutral-800 p-3">Status</th>
            </tr>
          </thead>
          <tbody>
            {reports.map((report) => {
              const reporterName = report.reporterName ?? "Name not provided"
              return (
                <tr key={report.id} className="align-top">
                  <td className="border-b border-neutral-800 p-3">
                    <div className="flex items-start gap-3">
                      <Avatar className="size-9 rounded-none border border-neutral-800 after:rounded-none">
                        {report.reporterAvatar ? (
                          <AvatarImage
                            src={report.reporterAvatar}
                            alt={`${reporterName}'s avatar`}
                            className="rounded-none"
                          />
                        ) : null}
                        <AvatarFallback className="rounded-none bg-neutral-900 text-xs text-neutral-300">
                          {initials(report.reporterName, report.reporterUsername)}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0">
                        <UserNameWithBadge
                          userId={report.reporterId}
                          username={report.reporterUsername}
                          name={reporterName}
                          className="font-medium text-neutral-100"
                        />
                        <p className="mt-1 text-neutral-400">
                          {report.reporterUsername
                            ? `@${report.reporterUsername.replace(/^@/, "")}`
                            : "Username not provided"}
                        </p>
                        <p className="mt-1 break-all font-mono text-[11px] text-neutral-500">
                          {report.reporterId}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="max-w-sm whitespace-pre-wrap break-words border-b border-neutral-800 p-3 text-neutral-300">
                    {report.reason}
                  </td>
                  <td className="max-w-sm border-b border-neutral-800 p-3">
                    <p className="whitespace-pre-wrap break-words text-neutral-300">
                      {report.postContent ?? "Post content is unavailable."}
                    </p>
                    <p className="mt-2 text-xs text-neutral-500">
                      Post ID: <span className="break-all font-mono">{report.reportedPostId}</span>
                    </p>
                    <p className="mt-1 text-xs text-neutral-500">
                      By {report.postAuthorName ?? "Unknown"}
                      {report.postAuthorUsername
                        ? ` (@${report.postAuthorUsername.replace(/^@/, "")})`
                        : ""}
                    </p>
                  </td>
                  <td className="whitespace-nowrap border-b border-neutral-800 p-3 text-neutral-400">
                    {formatSupportDate(report.createdAt)}
                  </td>
                  <td className="border-b border-neutral-800 p-3">
                    <label className="sr-only" htmlFor={`report-status-${report.id}`}>
                      Status for report {report.id}
                    </label>
                    <select
                      id={`report-status-${report.id}`}
                      value={report.status}
                      disabled={pendingId !== null}
                      onChange={(event) => {
                        const status = event.currentTarget.value
                        if (isPlatformReportStatus(status)) {
                          void updateStatus(report.id, status)
                        }
                      }}
                      className="rounded-none border border-neutral-800 bg-neutral-950 px-2 py-2 text-xs text-neutral-200 disabled:opacity-50"
                    >
                      {STATUSES.map((status) => (
                        <option key={status} value={status}>
                          {status.charAt(0).toUpperCase() + status.slice(1)}
                        </option>
                      ))}
                    </select>
                  </td>
                </tr>
              )
            })}
            {reports.length === 0 ? (
              <tr>
                <td colSpan={5} className="p-8 text-center text-sm text-neutral-500">
                  No user reports have been submitted.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
      {hasMore ? (
        <button
          type="button"
          onClick={() => void loadMore()}
          disabled={isLoadingMore}
          className="rounded-none border border-neutral-800 px-4 py-2 text-sm text-neutral-300 hover:bg-neutral-900/50 disabled:opacity-50"
        >
          {isLoadingMore ? "Loading..." : "Load more"}
        </button>
      ) : null}
    </section>
  )
}
