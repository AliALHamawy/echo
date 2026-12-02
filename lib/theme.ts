export type ThemePreference = "light" | "dark" | "system"

export function applyTheme(theme: ThemePreference) {
    const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches
    const isDark = theme === "dark" || (theme === "system" && prefersDark)
    const root = document.documentElement

    root.classList.toggle("dark", isDark)
    root.style.colorScheme = isDark ? "dark" : "light"
}

export function applyDisplayPreferences(preferences: {
    theme: ThemePreference
    reducedMotion: boolean
    compactFeed: boolean
}) {
    applyTheme(preferences.theme)
    const root = document.documentElement
    root.classList.toggle("reduced-motion", preferences.reducedMotion)
    root.classList.toggle("compact-feed", preferences.compactFeed)
}