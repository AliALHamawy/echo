"use client"

import SettibgCard from "@/components/myComponents/SettibgCard"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { LogOut, Trash2, KeyRound } from "lucide-react"
import { backend } from "@/lib/backend"
import { createSupabaseBrowserClient } from "@/lib/supabase"
import { getErrorMessage } from "@/lib/posts"
import { toast } from "@/lib/toast"
import { useRouter } from "next/navigation"
import { useEffect, useState } from "react"

const SecuritySettings = () => {
  const router = useRouter()
  const [email, setEmail] = useState("")
  const [isDeleteOpen, setIsDeleteOpen] = useState(false)
  const [confirmation, setConfirmation] = useState("")
  const [isDeleting, setIsDeleting] = useState(false)

  const [isPasswordOpen, setIsPasswordOpen] = useState(false)
  const [newPassword, setNewPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [isChangingPassword, setIsChangingPassword] = useState(false)

  useEffect(() => {
    void backend.authStore.load().then((record) => {
      if (record?.email) setEmail(record.email)
    })
  }, [])

  const user = backend.authStore.record
  const username = user?.username || user?.userName || ""

  const handleSignOut = () => {
    backend.authStore.clear()
    router.replace("/auth")
  }

  const closeDeleteDialog = () => {
    if (isDeleting) return
    setIsDeleteOpen(false)
    setConfirmation("")
  }

  const closePasswordDialog = () => {
    if (isChangingPassword) return
    setIsPasswordOpen(false)
    setNewPassword("")
    setConfirmPassword("")
  }

  const handleChangePassword = async () => {
    if (newPassword.length < 6) {
      toast.error("Password too short", "Use at least 6 characters.")
      return
    }
    if (newPassword !== confirmPassword) {
      toast.error("Passwords do not match", "Please re-enter your new password.")
      return
    }

    setIsChangingPassword(true)
    try {
      const { error } = await createSupabaseBrowserClient().auth.updateUser({
        password: newPassword,
      })
      if (error) throw error
      toast.success("Password updated", "Your password has been changed.")
      closePasswordDialog()
    } catch (error) {
      console.error("Password change failed:", error)
      toast.error("Unable to change password", getErrorMessage(error, "Please try again."))
    } finally {
      setIsChangingPassword(false)
    }
  }

  const handleDeleteAccount = async () => {
    if (!user || confirmation !== username) return

    setIsDeleting(true)
    try {
      const response = await fetch("/api/delete-account", { method: "POST" })
      if (!response.ok) {
        const body = await response.json().catch(() => ({}))
        throw new Error(body.error || "Unable to delete your account.")
      }
      backend.authStore.clear()
      toast.success("Account deleted", "Your account and all data have been removed.")
      router.replace("/auth")
    } catch (error) {
      console.error("Account deletion failed:", error)
      toast.error("Unable to delete account", getErrorMessage(error, "Please try again."))
      setIsDeleting(false)
    }
  }

  return (
    <>
      <div className="flex flex-col w-full border border-neutral-800 divide-y divide-neutral-800">
        <SettibgCard labelHeading="Email address">
          <Input
            value={email}
            readOnly
            disabled
            className="w-50 rounded-none bg-neutral-900/50 border-neutral-800 focus:ring-0 focus:ring-offset-0 focus-visible:ring-0 focus-visible:outline-none focus:outline-none"
            placeholder="example@gmail.com"
          />
        </SettibgCard>
        <SettibgCard labelHeading="Password" labelDescription="Change the password used to sign in.">
          <Button
            type="button"
            onClick={() => setIsPasswordOpen(true)}
            className="w-fit p-2 rounded-none text-xs bg-transparent text-foreground hover:bg-foreground/10 hover:text-foreground/80 border border-neutral-800"
          >
            <KeyRound /> Change
          </Button>
        </SettibgCard>
      </div>

      <span className="text-xs uppercase text-muted-foreground m-0 p-0">Session</span>
      <div className="flex flex-col w-full border border-neutral-800 divide-y divide-neutral-800">
        <SettibgCard labelHeading="Sign out" labelDescription="Sign out of Echo on this device.">
          <Button
            type="button"
            onClick={handleSignOut}
            className="w-fit p-2 rounded-none text-xs bg-transparent text-foreground hover:bg-foreground/10 hover:text-foreground/80 border border-neutral-800"
          >
            <LogOut /> Sign out
          </Button>
        </SettibgCard>
      </div>

      <span className="text-xs uppercase text-muted-foreground m-0 p-0">Danger zone</span>
      <div className="flex flex-col w-full border border-red-500/30 divide-y divide-neutral-800">
        <SettibgCard labelHeading="Delete account" labelDescription="Permanently remove your account and all data.">
          <Button
            type="button"
            onClick={() => setIsDeleteOpen(true)}
            className="w-fit p-2 rounded-none text-xs bg-destructive/75 transition-colors duration-75 hover:bg-destructive/90 text-foreground hover:text-foreground/80 border"
          >
            <Trash2 /> Delete account
          </Button>
        </SettibgCard>
      </div>

      {isPasswordOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="change-password-title"
        >
          <div className="w-full max-w-md border border-neutral-800 bg-neutral-950 p-6 shadow-xl">
            <div className="flex flex-col gap-2">
              <h2 id="change-password-title" className="text-lg font-semibold">
                Change password
              </h2>
              <p className="text-sm text-muted-foreground">
                Enter your new password. It must be at least 6 characters.
              </p>
              <Input
                type="password"
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
                placeholder="New password"
                autoFocus
                disabled={isChangingPassword}
                className="mt-2 rounded-none bg-neutral-900/50 border-neutral-800"
              />
              <Input
                type="password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                placeholder="Confirm new password"
                disabled={isChangingPassword}
                className="mt-2 rounded-none bg-neutral-900/50 border-neutral-800"
              />
              <div className="mt-4 flex justify-end gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={closePasswordDialog}
                  disabled={isChangingPassword}
                  className="rounded-none"
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  onClick={() => void handleChangePassword()}
                  disabled={isChangingPassword}
                  className="rounded-none"
                >
                  {isChangingPassword ? "Updating..." : "Update password"}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {isDeleteOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-account-title"
        >
          <div className="w-full max-w-md border border-red-500/40 bg-neutral-950 p-6 shadow-xl">
            <div className="flex flex-col gap-2">
              <h2 id="delete-account-title" className="text-lg font-semibold">
                Delete account?
              </h2>
              <p className="text-sm text-muted-foreground">
                This permanently deletes your account and all of its data. This action cannot be undone.
              </p>
              <p className="text-sm text-foreground">
                Type <span className="font-semibold">{username}</span> to confirm.
              </p>
              <Input
                value={confirmation}
                onChange={(event) => setConfirmation(event.target.value)}
                placeholder={username}
                autoFocus
                disabled={isDeleting}
                className="mt-2 rounded-none bg-neutral-900/50 border-neutral-800"
              />
              <div className="mt-4 flex justify-end gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={closeDeleteDialog}
                  disabled={isDeleting}
                  className="rounded-none"
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  onClick={() => void handleDeleteAccount()}
                  disabled={!username || confirmation !== username || isDeleting}
                  className="rounded-none"
                >
                  {isDeleting ? "Deleting..." : "Confirm delete"}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  )
}

export default SecuritySettings
