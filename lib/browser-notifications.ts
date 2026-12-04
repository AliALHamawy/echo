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

interface SystemNotificationOptions {
    title: string
    body: string
    url: string
    tag: string
}

export async function triggerSystemNotification({
    title,
    body,
    url,
    tag,
}: SystemNotificationOptions) {
    if (!canShowBrowserNotifications()) return

    try {
        const options: NotificationOptions = {
            body,
            icon: "/icon-192x192.png",
            badge: "/icon-192x192.png",
            tag,
            data: { url },
        }

        if ("serviceWorker" in navigator) {
            const registration = await navigator.serviceWorker.getRegistration()
            if (registration) {
                const readyRegistration = await navigator.serviceWorker.ready
                if (readyRegistration.showNotification) {
                    await readyRegistration.showNotification(title, options)
                    return
                }
            }
        }

        const notification = new window.Notification(title, options)
        notification.onclick = () => {
            window.focus()
            window.location.assign(url)
            notification.close()
        }
    } catch (error) {
        console.error("Unable to display system notification:", error)
    }
}
