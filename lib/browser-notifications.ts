const browserNotificationsPreferenceKey = "echo.browserNotifications.enabled"

export function getBrowserNotificationsPreference() {
    if (typeof window === "undefined") return false

    try {
        return window.localStorage.getItem(browserNotificationsPreferenceKey) === "true"
    } catch (error) {
        console.error("Unable to read browser notification preference:", error)
        return false
    }
}

export function setBrowserNotificationsPreference(enabled: boolean) {
    if (typeof window === "undefined") return
    window.localStorage.setItem(browserNotificationsPreferenceKey, String(enabled))
}

export function canShowBrowserNotifications() {
    return typeof window !== "undefined"
        && "Notification" in window
        && window.Notification.permission === "granted"
        && getBrowserNotificationsPreference()
}

export function showBrowserNotification(title: string, body: string, tag: string, targetUrl: string) {
    if (!canShowBrowserNotifications()) return

    try {
        const notification = new window.Notification(title, {
            body,
            icon: "/favicon.ico",
            badge: "/favicon.ico",
            tag,
        })
        notification.onclick = () => {
            window.focus()
            window.location.assign(targetUrl)
            notification.close()
        }
    } catch (error) {
        console.error("Unable to display browser notification:", error)
    }
}
