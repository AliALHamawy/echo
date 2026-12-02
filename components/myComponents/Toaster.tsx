"use client"

import { dismissToast, subscribeToToasts, type ToastMessage } from "@/lib/toast"
import { useEffect, useState } from "react"
import { CheckCircle2, XCircle, Info, X } from "lucide-react"
import { cn } from "@/lib/utils"

const ICONS = {
  success: CheckCircle2,
  error: XCircle,
  info: Info,
} as const

const TYPE_STYLES = {
  success: "text-green-600 dark:text-green-400",
  error: "text-red-600 dark:text-red-400",
  info: "text-blue-600 dark:text-blue-400",
} as const

function ToastItem({ toast }: { toast: ToastMessage }) {
  const Icon = ICONS[toast.type]
  return (
    <div
      role="status"
      className={cn(
        "flex items-start gap-3 border border-border bg-background p-3 text-foreground shadow-lg max-w-sm"
      )}
    >
      <Icon className={cn("size-5 shrink-0 mt-0.5", TYPE_STYLES[toast.type])} />
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-foreground">{toast.title}</p>
        {toast.description && (
          <p className="text-xs text-muted-foreground mt-0.5">{toast.description}</p>
        )}
      </div>
      <button
        onClick={() => dismissToast(toast.id)}
        className="text-muted-foreground hover:text-foreground transition-colors"
        aria-label="Dismiss"
      >
        <X className="size-4" />
      </button>
    </div>
  )
}

export default function Toaster() {
  const [toasts, setToasts] = useState<ToastMessage[]>([])

  useEffect(() => subscribeToToasts(setToasts), [])

  if (toasts.length === 0) return null

  return (
    <div className="fixed top-4 right-4 z-[100] flex flex-col gap-2 pointer-events-none">
      {toasts.map((t) => (
        <div key={t.id} className="pointer-events-auto">
          <ToastItem toast={t} />
        </div>
      ))}
    </div>
  )
}
