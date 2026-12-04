import SettibgCard from './SettibgCard'
import { Switch } from '@/components/ui/switch'
import { Button } from '@/components/ui/button'

interface NotificationsSettingsProps {
  notifications: {
    enabled: boolean
    messages: boolean
    mentions: boolean
    comments: boolean
    interactions: boolean
  }
  onChange: (key: keyof NotificationsSettingsProps["notifications"], value: boolean) => void
  browserNotificationsEnabled: boolean
  browserNotificationPermission: NotificationPermission | "unsupported"
  onBrowserNotificationsChange: (enabled: boolean) => void
  showIosInstallHint: boolean
  canInstallApp: boolean
  onInstallApp: () => void
}

const NotificationsSettings = ({
  notifications,
  onChange,
  browserNotificationsEnabled,
  browserNotificationPermission,
  onBrowserNotificationsChange,
  showIosInstallHint,
  canInstallApp,
  onInstallApp,
}: NotificationsSettingsProps) => {
  const browserNotificationStatus = browserNotificationPermission === "unsupported"
    ? "Unavailable"
    : browserNotificationPermission === "denied"
      ? "Blocked by browser"
      : browserNotificationsEnabled && browserNotificationPermission === "granted"
        ? "Enabled"
        : "Disabled"

  return (
    <>
      <div className="divide-y divide-border ">
        <SettibgCard labelHeading="Browser Notifications" labelDescription="Push / Desktop Notifications.">
          <div className="flex flex-col items-end gap-2">
            <div className="flex items-center gap-3">
              <span role="status" className="text-xs text-muted-foreground">{browserNotificationStatus}</span>
              <Button
                type="button"
                variant="outline"
                disabled={browserNotificationPermission === "unsupported" || browserNotificationPermission === "denied"}
                onClick={() => onBrowserNotificationsChange(!browserNotificationsEnabled)}
                className="rounded-none border-neutral-800 text-xs"
              >
                {browserNotificationsEnabled ? "Disable" : "Enable"}
              </Button>
            </div>
            {browserNotificationPermission === "denied" && (
              <p className="max-w-64 text-right text-xs text-muted-foreground">
                Browser notifications are blocked. Allow them for Echo in your browser&apos;s site settings.
              </p>
            )}
            {showIosInstallHint && (
              <p className="max-w-64 text-right text-xs text-muted-foreground">
                To receive notifications on iOS, tap Share → Add to Home Screen first.
              </p>
            )}
            {canInstallApp && (
              <Button
                type="button"
                variant="outline"
                onClick={onInstallApp}
                className="rounded-none border-neutral-800 text-xs"
              >
                Install App
              </Button>
            )}
          </div>
        </SettibgCard>
        <SettibgCard labelHeading="Enable notifications" labelDescription="Master switch for all Echo alerts.">
          <Switch checked={notifications.enabled} onCheckedChange={(value) => onChange("enabled", value)} />
        </SettibgCard>
        <SettibgCard labelHeading="Messages" labelDescription="Direct messages from people you follow.">
          <Switch checked={notifications.messages} disabled={!notifications.enabled} onCheckedChange={(value) => onChange("messages", value)} />
        </SettibgCard>
        <SettibgCard labelHeading="Mentions" labelDescription="When someone mentions you in a post.">
          <Switch checked={notifications.mentions} disabled={!notifications.enabled} onCheckedChange={(value) => onChange("mentions", value)} />
        </SettibgCard>
        <SettibgCard labelHeading="Comments" labelDescription="MaReplies to your posts and threads.">
          <Switch checked={notifications.comments} disabled={!notifications.enabled} onCheckedChange={(value) => onChange("comments", value)} />
        </SettibgCard>
        <SettibgCard labelHeading="Interactions" labelDescription="Likes, reposts, and new followers.">
          <Switch checked={notifications.interactions} disabled={!notifications.enabled} onCheckedChange={(value) => onChange("interactions", value)} />
        </SettibgCard>
      </div>
    </>
  )
}

export default NotificationsSettings