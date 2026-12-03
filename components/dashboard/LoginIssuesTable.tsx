"use client"

import { useState } from "react"
import { createSupabaseBrowserClient } from "@/lib/supabase"
import {
  formatLoginIssueReason,
  formatSupportDate,
  getSafeErrorMessage,
  normalizeLoginIssue,
  SUPPORT_PAGE_SIZE,
  type LoginIssueItem,
  type LoginIssueStatus,
} from "@/lib/support-dashboard"
import { toast } from "@/lib/toast"

const STATUSES: LoginIssueStatus[] = ["open", "resolved"]

function isLoginIssueStatus(value: string): value is LoginIssueStatus {
  return value === "open" || value === "resolved"
}

export default function LoginIssuesTable({
  issues: initialIssues,
  invalidRows,
  initialOffset,
  hasMore: hasMoreInitially,
}: {
  issues: LoginIssueItem[]
  invalidRows: number
  initialOffset: number
  hasMore: boolean
}) {
  const [issues, setIssues] = useState(initialIssues)
  const [invalidRowCount, setInvalidRowCount] = useState(invalidRows)
  const [offset, setOffset] = useState(initialOffset)
  const [hasMore, setHasMore] = useState(hasMoreInitially)
  const [pendingId, setPendingId] = useState<string | null>(null)
  const [isLoadingMore, setIsLoadingMore] = useState(false)
  const [errorMessage, setErrorMessage] = useState("")

  const updateStatus = async (id: string, status: LoginIssueStatus) => {
    setPendingId(id)
    setErrorMessage("")

    try {
      const { data, error } = await createSupabaseBrowserClient()
        .from("login_issue_reports")
        .update({ status })
        .eq("id", id)
        .select("id")
        .maybeSingle()

      if (error) throw error
      if (!data) throw new Error("The login issue was not updated.")

      setIssues((current) =>
        current.map((issue) => (issue.id === id ? { ...issue, status } : issue))
      )
      toast.success(
        "Login issue updated",
        status === "resolved" ? "Marked as resolved." : "Reopened for follow-up."
      )
    } catch (error) {
      const message = getSafeErrorMessage(error, "Unable to update this login issue.")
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
        .from("login_issue_reports")
        .select("id, full_name, username, email, reason, message, status, created_at")
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .range(offset, offset + SUPPORT_PAGE_SIZE - 1)

      if (error) throw error

      const rows: unknown = data
      if (!Array.isArray(rows)) {
        throw new Error("Sign-in issue requests returned an unexpected response.")
      }

      const normalized = rows.map(normalizeLoginIssue)
      const nextIssues = normalized.filter(
        (issue): issue is LoginIssueItem => issue !== null
      )

      setIssues((current) => [...current, ...nextIssues])
      setInvalidRowCount((current) => current + rows.length - nextIssues.length)
      setOffset((current) => current + rows.length)
      setHasMore(rows.length === SUPPORT_PAGE_SIZE)
    } catch (error) {
      const message = getSafeErrorMessage(error, "Unable to load more sign-in requests.")
      setErrorMessage(message)
      toast.error("Could not load requests", message)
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
          {invalidRowCount} record{invalidRowCount === 1 ? "" : "s"} could not be displayed because its data was incomplete.
        </p>
      ) : null}

      <div className="overflow-x-auto border border-neutral-800">
        <table className="w-full min-w-[900px] border-collapse text-left text-sm">
          <thead className="bg-neutral-900/50 text-xs uppercase tracking-wide text-neutral-400">
            <tr>
              <th scope="col" className="border-b border-neutral-800 p-3">Contact</th>
              <th scope="col" className="border-b border-neutral-800 p-3">Issue</th>
              <th scope="col" className="border-b border-neutral-800 p-3">Details</th>
              <th scope="col" className="border-b border-neutral-800 p-3">Submitted</th>
              <th scope="col" className="border-b border-neutral-800 p-3">Status</th>
            </tr>
          </thead>
          <tbody>
            {issues.map((issue) => (
              <tr key={issue.id} className="align-top">
                <td className="border-b border-neutral-800 p-3">
                  <p className="font-medium text-neutral-100">{issue.fullName ?? "Name not provided"}</p>
                  {issue.username ? (
                    <p className="mt-1 text-neutral-400">@{issue.username.replace(/^@/, "")}</p>
                  ) : null}
                  <p className="mt-1 break-all text-xs text-neutral-500">
                    {issue.email ?? "No email provided"}
                  </p>
                </td>
                <td className="border-b border-neutral-800 p-3 text-neutral-300">
                  {formatLoginIssueReason(issue.reason)}
                </td>
                <td className="max-w-md whitespace-pre-wrap break-words border-b border-neutral-800 p-3 text-neutral-300">
                  {issue.message}
                </td>
                <td className="whitespace-nowrap border-b border-neutral-800 p-3 text-neutral-400">
                  {formatSupportDate(issue.createdAt)}
                </td>
                <td className="border-b border-neutral-800 p-3">
                  <label className="sr-only" htmlFor={`login-issue-status-${issue.id}`}>
                    Status for login issue {issue.id}
                  </label>
                  <select
                    id={`login-issue-status-${issue.id}`}
                    value={issue.status}
                    disabled={pendingId !== null}
                    onChange={(event) => {
                      const status = event.currentTarget.value
                      if (isLoginIssueStatus(status)) void updateStatus(issue.id, status)
                    }}
                    className="rounded-none border border-neutral-800 bg-neutral-950 px-2 py-2 text-xs text-neutral-200 disabled:opacity-50"
                  >
                    {STATUSES.map((status) => (
                      <option key={status} value={status}>
                        {status === "open" ? "Open" : "Resolved"}
                      </option>
                    ))}
                  </select>
                </td>
              </tr>
            ))}
            {issues.length === 0 ? (
              <tr>
                <td colSpan={5} className="p-8 text-center text-sm text-neutral-500">
                  No sign-in issue requests yet.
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
