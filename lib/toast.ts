export type ToastType = "success" | "error" | "info"

export interface ToastMessage {
  id: string
  type: ToastType
  title: string
  description?: string
}

type Listener = (toasts: ToastMessage[]) => void

const listeners = new Set<Listener>()
let toasts: ToastMessage[] = []

function emit() {
  for (const listener of listeners) listener(toasts)
}

export function subscribeToToasts(listener: Listener) {
  listeners.add(listener)
  listener(toasts)
  return () => {
    listeners.delete(listener)
  }
}

export function pushToast(toast: Omit<ToastMessage, "id">) {
  const id = crypto.randomUUID()
  toasts = [...toasts, { ...toast, id }]
  emit()
  setTimeout(() => dismissToast(id), 4000)
}

export function dismissToast(id: string) {
  toasts = toasts.filter((toast) => toast.id !== id)
  emit()
}

export const toast = {
  success(title: string, description?: string) {
    pushToast({ type: "success", title, description })
  },
  error(title: string, description?: string) {
    pushToast({ type: "error", title, description })
  },
  info(title: string, description?: string) {
    pushToast({ type: "info", title, description })
  },
}
