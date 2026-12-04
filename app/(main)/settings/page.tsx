"use client"

import ApperanceSettings from "@/components/myComponents/ApperanceSettings"
import GeneralSettings from "@/components/myComponents/GeneralSettings"
import NotificationsSettings from "@/components/myComponents/NotificationsSettings"
import SecuritySettings from "@/components/myComponents/SecuritySettings"
import { Button } from "@/components/ui/button"
import { backend } from "@/lib/backend"
import { applyDisplayPreferences, type ThemePreference } from "@/lib/theme"
import { toast } from "@/lib/toast"
import { getErrorMessage } from "@/lib/posts"
import { getBrowserNotificationsPreference, setBrowserNotificationsPreference } from "@/lib/browser-notifications"
import { usePwaInstall } from "@/components/myComponents/PwaInstallProvider"
import { AnimatePresence, motion } from "framer-motion"
import { useEffect, useState, useSyncExternalStore } from "react"
import { twMerge } from "tailwind-merge"

type FilterTab = "General" | "Apperance" | "Notifications" | "Security"

type NotificationSettings = {
  enabled: boolean
  messages: boolean
  mentions: boolean
  comments: boolean
  interactions: boolean
}

type SettingsState = {
  accountPrivacy: string
  followRequests: string
  country: string
  theme: ThemePreference
  reducedMotion: boolean
  compactFeed: boolean
  notifications: NotificationSettings
}

const defaultSettings: SettingsState = {
  accountPrivacy: "public",
  followRequests: "direct_follow",
  country: "US",
  theme: "dark",
  reducedMotion: false,
  compactFeed: false,
  notifications: {
    enabled: true,
    messages: true,
    mentions: true,
    comments: true,
    interactions: true,
  },
}

const isThemePreference = (value: unknown): value is ThemePreference =>
  value === "light" || value === "dark" || value === "system"

const subscribeToClientEnvironment = () => () => {}

const getIosSafariInstallHint = () => {
  const userAgent = window.navigator.userAgent
  const isIos = /iPad|iPhone|iPod/.test(userAgent)
    || (window.navigator.platform === "MacIntel" && window.navigator.maxTouchPoints > 1)
  const isSafari = /Safari/.test(userAgent)
    && !/(CriOS|FxiOS|EdgiOS|OPiOS)/.test(userAgent)
  const isStandalone = window.matchMedia("(display-mode: standalone)").matches
  return isIos && isSafari && !isStandalone
}

const getServerIosSafariInstallHint = () => false

function isNotificationSettings(value: unknown): value is Partial<NotificationSettings> {
  return typeof value === "object" && value !== null
}

function normalizeSettings(raw: unknown): SettingsState {
  const source = (raw && typeof raw === "object" ? raw : {}) as Partial<SettingsState>
  return {
    accountPrivacy: typeof source.accountPrivacy === "string" ? source.accountPrivacy : defaultSettings.accountPrivacy,
    followRequests: typeof source.followRequests === "string" ? source.followRequests : defaultSettings.followRequests,
    country: typeof source.country === "string" ? source.country : defaultSettings.country,
    theme: isThemePreference(source.theme) ? source.theme : defaultSettings.theme,
    reducedMotion: typeof source.reducedMotion === "boolean" ? source.reducedMotion : defaultSettings.reducedMotion,
    compactFeed: typeof source.compactFeed === "boolean" ? source.compactFeed : defaultSettings.compactFeed,
    notifications: {
      ...defaultSettings.notifications,
      ...(isNotificationSettings(source.notifications) ? source.notifications : {}),
    },
  }
}

const Settings = () => {
  const [tab, setTab] = useState<FilterTab>("General")
  const [settings, setSettings] = useState<SettingsState>(defaultSettings)
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [browserNotificationsEnabled, setBrowserNotificationsEnabled] = useState(false)
  const [browserNotificationPermission, setBrowserNotificationPermission] = useState<NotificationPermission | "unsupported">("default")
  const showIosInstallHint = useSyncExternalStore(
    subscribeToClientEnvironment,
    getIosSafariInstallHint,
    getServerIosSafariInstallHint,
  )
  const { canInstallApp, installApp } = usePwaInstall()

  useEffect(() => {
    const syncBrowserNotificationSettings = () => {
      if (typeof window === "undefined") return
      const supported = "Notification" in window
      setBrowserNotificationPermission(supported ? window.Notification.permission : "unsupported")
      setBrowserNotificationsEnabled(
        supported
        && window.Notification.permission === "granted"
        && getBrowserNotificationsPreference()
      )
    }

    syncBrowserNotificationSettings()
    window.addEventListener("focus", syncBrowserNotificationSettings)
    window.addEventListener("storage", syncBrowserNotificationSettings)
    return () => {
      window.removeEventListener("focus", syncBrowserNotificationSettings)
      window.removeEventListener("storage", syncBrowserNotificationSettings)
    }
  }, [])

  useEffect(() => {
    let active = true

    const loadSettings = async () => {
      try {
        const record = await backend.authStore.load()
        if (!active) return
        const normalized = normalizeSettings(record?.settings)
        setSettings(normalized)
        applyDisplayPreferences(normalized)
      } catch (error) {
        console.error("Unable to load settings:", error)
        if (!active) return
        toast.error("Unable to load settings", getErrorMessage(error, "Please try again."))
      } finally {
        if (active) setIsLoading(false)
      }
    }

    void loadSettings()
    return () => {
      active = false
    }
  }, [])

  useEffect(() => backend.authStore.onChange(() => {
    const savedSettings = backend.authStore.record?.settings
    if (typeof savedSettings !== "object" || savedSettings === null) return
    const theme = (savedSettings as Record<string, unknown>).theme
    if (!isThemePreference(theme)) return
    setSettings((current) => current.theme === theme ? current : { ...current, theme })
  }), [])

  const updateSetting = <K extends keyof SettingsState>(key: K, value: SettingsState[K]) => {
    setSettings((current) => {
      const next = { ...current, [key]: value }
      applyDisplayPreferences(next)
      return next
    })
    setSaved(false)
  }

  const updateBrowserNotifications = async (enabled: boolean) => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      setBrowserNotificationPermission("unsupported")
      return
    }

    try {
      if (!enabled) {
        setBrowserNotificationsPreference(false)
        setBrowserNotificationsEnabled(false)
        return
      }

      const permission = window.Notification.permission === "default"
        ? await window.Notification.requestPermission()
        : window.Notification.permission
      setBrowserNotificationPermission(permission)
      if (permission !== "granted") {
        setBrowserNotificationsPreference(false)
        setBrowserNotificationsEnabled(false)
        return
      }

      setBrowserNotificationsPreference(true)
      setBrowserNotificationsEnabled(true)
      toast.success("Browser notifications enabled", "Echo alerts can now appear on your desktop.")
    } catch (error) {
      console.error("Unable to update browser notification preference:", error)
      toast.error("Unable to update browser notifications", getErrorMessage(error, "Please try again."))
    }
  }

  const handleInstallApp = async () => {
    try {
      if (await installApp()) {
        toast.success("Echo installed", "You can now open Echo from your apps.")
      }
    } catch (error) {
      console.error("Unable to install Echo:", error)
      toast.error("Unable to install Echo", getErrorMessage(error, "Please try again."))
    }
  }

  const saveSettings = async () => {
    const user = backend.authStore.record
    if (!user) {
      toast.error("You must be signed in to save settings.")
      return
    }

    setSaved(false)
    setIsSaving(true)

    try {
      const updatedUser = await backend.collection("users").update(user.id, {
        settings,
        country: settings.country,
        accountPrivacy: settings.accountPrivacy,
        followRequests: settings.followRequests === "requires_approval" ? "approval" : "direct",
        reducedMotion: settings.reducedMotion,
        compactFeed: settings.compactFeed,
        allowMessages: settings.notifications.enabled && settings.notifications.messages,
        allowMentions: settings.notifications.enabled && settings.notifications.mentions,
        allowComments: settings.notifications.enabled && settings.notifications.comments,
        allowInteractions: settings.notifications.enabled && settings.notifications.interactions,
      })
      backend.authStore.save(backend.authStore.token, updatedUser)
      setSaved(true)
      toast.success("Settings saved", "Your preferences have been updated.")
    } catch (error) {
      console.error("Unable to save settings:", error)
      toast.error("Unable to save settings", getErrorMessage(error, "Please try again."))
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="flex flex-col justify-center items-center py-10 px-4">
      <div className="max-w-168.75 w-full flex flex-col gap-4">
        <div className="flex flex-col">
          <span className="text-xl font-bold">Settings</span>
          <span className="text-xs text-muted-foreground">
            Manage your account preferences and app configurations.
          </span>
        </div>

        <div className="flex rounded-2xl p-1 border border-muted w-fit bg-background">
          {(["General", "Apperance", "Notifications", "Security"] as FilterTab[]).map((myTab) => {
            const isActive = tab === myTab
            return (
              <button
                key={myTab}
                onClick={() => setTab(myTab)}
                className={twMerge(
                  "relative text-sm px-3 py-1 rounded-xl transition-colors duration-200 capitalize select-none font-medium z-10",
                  isActive ? "text-primary-foreground" : "text-muted-foreground hover:text-foreground"
                )}
              >
                <span className="relative z-10">{myTab}</span>
                {isActive && (
                  <motion.div
                    layoutId="settings-active-pill"
                    className="absolute inset-0 bg-foreground rounded-xl z-0"
                    transition={{ type: "spring", stiffness: 380, damping: 30 }}
                  />
                )}
              </button>
            )
          })}
        </div>

        {isLoading ? (
          <p className="text-sm text-muted-foreground">Loading settings...</p>
        ) : (
          <AnimatePresence mode="wait">
            <span className="text-xs uppercase text-muted-foreground m-0 p-0">{tab}</span>
            {tab === "Security" ? (
              <SecuritySettings key="security" />
            ) : (
              <div className="flex flex-col w-full border border-border" key="settings">
                <motion.div className="flex flex-col w-full divide-y divide-border">
                  {tab === "General" && (
                    <GeneralSettings
                      accountPrivacy={settings.accountPrivacy}
                      followRequests={settings.followRequests}
                      country={settings.country}
                      onAccountPrivacyChange={(value) => updateSetting("accountPrivacy", value)}
                      onFollowRequestsChange={(value) => updateSetting("followRequests", value)}
                      onCountryChange={(value) => updateSetting("country", value)}
                    />
                  )}
                  {tab === "Apperance" && (
                    <ApperanceSettings
                      theme={settings.theme}
                      reducedMotion={settings.reducedMotion}
                      compactFeed={settings.compactFeed}
                      onThemeChange={(value) => updateSetting("theme", value as ThemePreference)}
                      onReducedMotionChange={(value) => updateSetting("reducedMotion", value)}
                      onCompactFeedChange={(value) => updateSetting("compactFeed", value)}
                    />
                  )}
                  {tab === "Notifications" && (
                    <NotificationsSettings
                      notifications={settings.notifications}
                      onChange={(key, value) =>
                        updateSetting("notifications", { ...settings.notifications, [key]: value })
                      }
                      browserNotificationsEnabled={browserNotificationsEnabled}
                      browserNotificationPermission={browserNotificationPermission}
                      onBrowserNotificationsChange={(enabled) => void updateBrowserNotifications(enabled)}
                      showIosInstallHint={showIosInstallHint}
                      canInstallApp={canInstallApp}
                      onInstallApp={() => void handleInstallApp()}
                    />
                  )}
                  <div className="flex items-center justify-end gap-3 m-3">
                    {saved && <span className="text-xs text-muted-foreground">Saved</span>}
                    <Button
                      onClick={() => void saveSettings()}
                      disabled={isSaving}
                      className="w-25 rounded-none text-xs"
                    >
                      {isSaving ? "Saving..." : "Save changes"}
                    </Button>
                  </div>
                </motion.div>
              </div>
            )}
          </AnimatePresence>
        )}
      </div>
    </div>
  )
}

export default Settings
