export interface NotificationPreferences {
    enabled: boolean
    messages: boolean
    mentions: boolean
    comments: boolean
    interactions: boolean
}

export const defaultNotificationPreferences: NotificationPreferences = {
    enabled: true,
    messages: true,
    mentions: true,
    comments: true,
    interactions: true,
}

export function getNotificationPreferences(settings: unknown): NotificationPreferences {
    if (!settings || typeof settings !== "object") return defaultNotificationPreferences

    const notifications = (settings as { notifications?: unknown }).notifications
    if (!notifications || typeof notifications !== "object") return defaultNotificationPreferences

    return {
        ...defaultNotificationPreferences,
        ...Object.fromEntries(
            Object.entries(notifications).filter(([, value]) => typeof value === "boolean")
        ),
    } as NotificationPreferences
}

export function isNotificationEnabled(
    type: string,
    preferences: NotificationPreferences
) {
    if (!preferences.enabled) return false
    if (type === "message") return preferences.messages
    if (type === "comment") return preferences.comments
    if (type === "mention") return preferences.mentions
    if (type === "follow" || type === "like" || type === "post") return preferences.interactions
    return true
}

export function getEnabledNotificationTypes(preferences: NotificationPreferences) {
    if (!preferences.enabled) return []

    return ["message", "follow", "like", "post", "comment", "mention"]
        .filter((type) => isNotificationEnabled(type, preferences))
}
