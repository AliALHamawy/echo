export type LoginIssueStatus = "open" | "resolved"
export type PlatformReportStatus = "open" | "reviewed" | "resolved"
export const SUPPORT_PAGE_SIZE = 50

export const PLATFORM_REPORT_SELECT = `
  id,
  reporter_id,
  reported_post_id,
  reason,
  status,
  created_at,
  reporter:profiles!reports_reporter_id_fkey (
    id,
    username,
    full_name,
    avatar_url
  ),
  target:posts!reports_reported_post_id_fkey (
    id,
    content,
    author:profiles!posts_author_id_fkey (
      id,
      username,
      full_name
    )
  )
`

export type LoginIssueItem = {
  id: string
  fullName: string | null
  username: string | null
  email: string | null
  reason: string
  message: string
  status: LoginIssueStatus
  createdAt: string
}

export type PlatformReportItem = {
  id: string
  reporterId: string
  reporterName: string | null
  reporterUsername: string | null
  reporterAvatar: string | null
  reportedPostId: string
  postContent: string | null
  postAuthorName: string | null
  postAuthorUsername: string | null
  reason: string
  status: PlatformReportStatus
  createdAt: string
}

type DataRecord = Record<string, unknown>

function asRecord(value: unknown): DataRecord | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return null
  }

  return value as DataRecord
}

function asText(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null
}

function asRelation(value: unknown): DataRecord | null {
  return asRecord(Array.isArray(value) ? value[0] : value)
}

export function getSafeErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message.trim()) {
    return error.message
  }

  if (typeof error === "string" && error.trim()) {
    return error.trim()
  }

  if (
    typeof error === "object" &&
    error !== null &&
    "message" in error &&
    typeof error.message === "string" &&
    error.message.trim()
  ) {
    return error.message
  }

  return fallback
}

export function normalizeLoginIssue(value: unknown): LoginIssueItem | null {
  const record = asRecord(value)
  if (!record) return null

  const id = asText(record.id)
  const reason = asText(record.reason)
  const message = asText(record.message)
  const createdAt = asText(record.created_at)
  const status = record.status

  if (
    !id ||
    !reason ||
    !message ||
    !createdAt ||
    (status !== "open" && status !== "resolved")
  ) {
    return null
  }

  return {
    id,
    fullName: asText(record.full_name),
    username: asText(record.username),
    email: asText(record.email),
    reason,
    message,
    status,
    createdAt,
  }
}

export function normalizePlatformReport(value: unknown): PlatformReportItem | null {
  const record = asRecord(value)
  if (!record) return null

  const id = asText(record.id)
  const reporterId = asText(record.reporter_id)
  const reportedPostId = asText(record.reported_post_id)
  const reason = asText(record.reason)
  const createdAt = asText(record.created_at)
  const status = record.status

  if (
    !id ||
    !reporterId ||
    !reportedPostId ||
    !reason ||
    !createdAt ||
    (status !== "open" && status !== "reviewed" && status !== "resolved")
  ) {
    return null
  }

  const reporter = asRelation(record.reporter)
  const post = asRelation(record.target)
  const postAuthor = asRelation(post?.author)

  return {
    id,
    reporterId,
    reporterName: asText(reporter?.full_name),
    reporterUsername: asText(reporter?.username),
    reporterAvatar: asText(reporter?.avatar_url),
    reportedPostId,
    postContent: asText(post?.content),
    postAuthorName: asText(postAuthor?.full_name),
    postAuthorUsername: asText(postAuthor?.username),
    reason,
    status,
    createdAt,
  }
}

export function formatSupportDate(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return "Unknown date"

  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date)
}

export function formatLoginIssueReason(value: string): string {
  const labels: Record<string, string> = {
    wrong_password: "Password not accepted",
    password_reset: "Password reset",
    account_locked: "Locked account",
    verification: "Account verification",
    other: "Other",
  }

  return labels[value] ?? value
}
