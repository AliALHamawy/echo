"use client"

import { useState } from "react"
import { createSupabaseBrowserClient } from "@/lib/supabase"
import { getSafeErrorMessage } from "@/lib/support-dashboard"
import { toast } from "@/lib/toast"

const REASONS = [
  { value: "wrong_password", label: "Password is not accepted" },
  { value: "password_reset", label: "Password reset issue" },
  { value: "account_locked", label: "Account locked" },
  { value: "verification", label: "Account verification" },
  { value: "other", label: "Other sign-in issue" },
] as const

type LoginIssueFormProps = {
  onClose: () => void
}

export default function LoginIssueForm({ onClose }: LoginIssueFormProps) {
  const [fullName, setFullName] = useState("")
  const [username, setUsername] = useState("")
  const [email, setEmail] = useState("")
  const [reason, setReason] = useState("")
  const [message, setMessage] = useState("")
  const [errorMessage, setErrorMessage] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const trimmedFullName = fullName.trim()
    const trimmedUsername = username.trim().replace(/^@/, "")
    const trimmedEmail = email.trim()
    const trimmedMessage = message.trim()

    if (!trimmedFullName && !trimmedUsername) {
      setErrorMessage("Enter your name or username so support can identify your account.")
      return
    }
    if (!reason) {
      setErrorMessage("Choose the sign-in issue that best matches your problem.")
      return
    }
    if (trimmedMessage.length < 10) {
      setErrorMessage("Add a few more details so support can help.")
      return
    }

    setErrorMessage("")
    setIsSubmitting(true)

    try {
      const { error } = await createSupabaseBrowserClient()
        .from("login_issue_reports")
        .insert({
          full_name: trimmedFullName || null,
          username: trimmedUsername || null,
          email: trimmedEmail || null,
          reason,
          message: trimmedMessage,
        })

      if (error) throw error

      toast.success(
        "Request sent",
        "Support received your sign-in issue and will review it."
      )
      onClose()
    } catch (error) {
      const safeMessage = getSafeErrorMessage(
        error,
        "Unable to send your request. Please try again."
      )
      setErrorMessage(safeMessage)
      toast.error("Request not sent", safeMessage)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <section
      id="login-issue-form"
      className="mt-4 border border-neutral-800 bg-neutral-900/50 p-4 text-foreground"
      aria-labelledby="login-issue-title"
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 id="login-issue-title" className="text-sm font-semibold">
            Get help signing in
          </h2>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            Enter your name or username. Email is optional.
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          disabled={isSubmitting}
          className="rounded-none border border-neutral-800 px-2 py-1 text-xs text-neutral-300 hover:bg-neutral-900 disabled:opacity-50"
        >
          Close
        </button>
      </div>

      <form onSubmit={handleSubmit} className="mt-4 space-y-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="space-y-1 text-xs text-neutral-300">
            <span>Full name</span>
            <input
              value={fullName}
              onChange={(event) => setFullName(event.currentTarget.value)}
              maxLength={120}
              autoComplete="name"
              className="w-full rounded-none border border-neutral-800 bg-neutral-950 px-3 py-2 text-sm text-neutral-100 outline-none focus-visible:border-neutral-500"
            />
          </label>
          <label className="space-y-1 text-xs text-neutral-300">
            <span>Username</span>
            <input
              value={username}
              onChange={(event) => setUsername(event.currentTarget.value)}
              maxLength={64}
              autoComplete="username"
              className="w-full rounded-none border border-neutral-800 bg-neutral-950 px-3 py-2 text-sm text-neutral-100 outline-none focus-visible:border-neutral-500"
            />
          </label>
        </div>

        <label className="block space-y-1 text-xs text-neutral-300">
          <span>Email address (optional)</span>
          <input
            type="email"
            value={email}
            onChange={(event) => setEmail(event.currentTarget.value)}
            maxLength={320}
            autoComplete="email"
            className="w-full rounded-none border border-neutral-800 bg-neutral-950 px-3 py-2 text-sm text-neutral-100 outline-none focus-visible:border-neutral-500"
          />
        </label>

        <label className="block space-y-1 text-xs text-neutral-300">
          <span>Issue category</span>
          <select
            required
            value={reason}
            onChange={(event) => setReason(event.currentTarget.value)}
            className="w-full rounded-none border border-neutral-800 bg-neutral-950 px-3 py-2 text-sm text-neutral-100 outline-none focus-visible:border-neutral-500"
          >
            <option value="">Choose an issue</option>
            {REASONS.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </label>

        <label className="block space-y-1 text-xs text-neutral-300">
          <span>What happened?</span>
          <textarea
            required
            minLength={10}
            maxLength={3000}
            rows={4}
            value={message}
            onChange={(event) => setMessage(event.currentTarget.value)}
            className="w-full resize-y rounded-none border border-neutral-800 bg-neutral-950 px-3 py-2 text-sm text-neutral-100 outline-none focus-visible:border-neutral-500"
          />
        </label>

        {errorMessage ? (
          <p role="alert" className="border border-neutral-800 p-3 text-xs text-red-300">
            {errorMessage}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full rounded-none border border-neutral-700 bg-neutral-100 px-3 py-2 text-sm font-medium text-neutral-950 hover:bg-white disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isSubmitting ? "Sending request..." : "Send support request"}
        </button>
      </form>
    </section>
  )
}
