"use client"

import { backend } from "@/lib/backend"
import { applyDisplayPreferences, type ThemePreference } from "@/lib/theme"
import { useEffect } from "react"

const ThemeSync = () => {
    useEffect(() => {
        const syncTheme = () => {
            const settings = backend.authStore.record?.settings as {
                theme?: ThemePreference
                reducedMotion?: boolean
                compactFeed?: boolean
            } | undefined
            applyDisplayPreferences({
                theme: settings?.theme || "dark",
                reducedMotion: settings?.reducedMotion ?? false,
                compactFeed: settings?.compactFeed ?? false,
            })
        }

        syncTheme()
        const unsubscribe = backend.authStore.onChange(syncTheme)
        const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)")
        mediaQuery.addEventListener("change", syncTheme)

        return () => {
            unsubscribe()
            mediaQuery.removeEventListener("change", syncTheme)
        }
    }, [])

    return null
}

export default ThemeSync