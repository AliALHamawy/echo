'use client'
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { createSupabaseBrowserClient } from "@/lib/supabase";
import { getNotInterestedAuthorIds } from "@/lib/preferences";
import { getNotificationPreferences, isNotificationEnabled } from "@/lib/notification-preferences";
import { getErrorMessage } from "@/lib/posts";
import { toast } from "@/lib/toast";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useUnreadCounts } from "@/components/myComponents/UnreadCountsProvider";
import { AtSign, Check, FileText, Heart, MessageSquare, MoreVertical, Trash2 } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { twMerge } from "tailwind-merge";
import { AnimatePresence, motion } from "framer-motion";
import Link from "next/link";
import { getProfileHref } from "@/lib/profile";
import UserNameWithBadge from "@/components/myComponents/UserNameWithBadge";

export type NotificationType = "follow" | "follow_request" | "message" | "comment" | "mention" | "like" | "post";

export interface NotificationItem {
  id: string;
  type: NotificationType;
  user: {
    id?: string;
    name: string;
    username?: string;
    initials: string;
    avatar?: string;
  };
  actionText: string;
  commentOrSnippet?: string;
  time: string;
  isUnread: boolean;
  followingState?: boolean;
  followRequestId?: string;
  requesterId?: string;
  createdAt: string;
}

interface NotificationRecord {
  id: string;
  type: Exclude<NotificationType, "follow_request">;
  read: boolean;
  created_at: string;
  actor:
    | {
        id: string;
        full_name: string | null;
        username: string;
        avatar_url: string | null;
      }
    | {
        id: string;
        full_name: string | null;
        username: string;
        avatar_url: string | null;
      }[]
    | null;
}

interface FollowRequestRecord {
  id: string;
  requester_id: string;
  created_at: string;
}

const notificationActionText: Record<NotificationType, string> = {
  follow: "started following you",
  follow_request: "requested to follow you",
  message: "sent you a message",
  comment: "commented on your post",
  mention: "mentioned you in a post",
  like: "liked your post",
  post: "shared a new post",
};

const formatNotificationTime = (createdAt: string) => {
  const elapsedSeconds = Math.max(
    0,
    Math.floor((Date.now() - new Date(createdAt).getTime()) / 1000)
  );

  if (elapsedSeconds < 60) return "just now";
  if (elapsedSeconds < 3600) return `${Math.floor(elapsedSeconds / 60)}m ago`;
  if (elapsedSeconds < 86400) return `${Math.floor(elapsedSeconds / 3600)}h ago`;
  if (elapsedSeconds < 604800) return `${Math.floor(elapsedSeconds / 86400)}d ago`;

  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
  }).format(new Date(createdAt));
};

const mapNotification = (record: NotificationRecord): NotificationItem => {
  const actor = Array.isArray(record.actor) ? record.actor[0] : record.actor;
  const name = actor?.full_name || actor?.username || "Echo user";

  return {
    id: record.id,
    type: record.type,
    user: {
      id: actor?.id,
      name,
      username: actor?.username,
      initials: name.slice(0, 2).toUpperCase(),
      avatar: actor?.avatar_url ?? undefined,
    },
    actionText: notificationActionText[record.type],
    time: formatNotificationTime(record.created_at),
    isUnread: !record.read,
    followingState: false,
    createdAt: record.created_at,
  };
};

interface ReturnedElementProps {
  item: NotificationItem;
  onToggleFollow: (id: string) => void;
  onRespondToFollowRequest: (item: NotificationItem, accept: boolean) => void;
  busyRequestId: string | null;
}

type FilterTab = "all" | "unreaded" | "mentions";

const ReturnedElement = ({
  item,
  onToggleFollow,
  onRespondToFollowRequest,
  busyRequestId,
}: ReturnedElementProps) => {
  switch (item.type) {
    case "follow":
      return (
        <button
          onClick={() => onToggleFollow(item.id)}
          className={twMerge(
            "px-3.5 py-1 rounded-full text-xs font-medium transition-all duration-200 select-none shrink-0 border-0",
            item.followingState
              ? "bg-secondary text-secondary-foreground hover:bg-secondary/80"
              : "bg-transparent text-foreground hover:bg-accent"
          )}
        >
          {item.followingState ? "Following" : "Follow"}
        </button>
      );
    case "follow_request":
      return (
        <div className="flex shrink-0 gap-2">
          <button
            type="button"
            disabled={busyRequestId !== null}
            onClick={() => onRespondToFollowRequest(item, false)}
            className="px-3.5 py-1 rounded-none text-xs font-medium border-0 bg-transparent text-foreground hover:bg-accent disabled:opacity-60"
          >
            Decline
          </button>
          <button
            type="button"
            disabled={busyRequestId !== null}
            onClick={() => onRespondToFollowRequest(item, true)}
            className="px-3.5 py-1 rounded-none text-xs font-medium border-0 bg-foreground text-background hover:bg-foreground/90 disabled:opacity-60"
          >
            Accept
          </button>
        </div>
      );
    case "message":
      return (
        <div className="border roundwd-sm flex justify-center tems-center p-1 text-sm text-muted-foreground">
          <MessageSquare height={15} width={15} />
        </div>
      );
    case "mention":
      return (
        <div className="border roundwd-sm flex justify-center tems-center p-1 text-sm text-muted-foreground">
          <AtSign height={15} width={15} />
        </div>
      );
    case "like":
      return (
        <div className="border roundwd-sm flex justify-center tems-center p-1 text-sm text-muted-foreground">
          <Heart height={15} width={15} />
        </div>
      );
    case "comment":
      return (
        <div className="border roundwd-sm flex justify-center tems-center p-1 text-sm text-muted-foreground">
          <MessageSquare height={15} width={15} />
        </div>
      );
    case "post":
      return (
        <div className="border roundwd-sm flex justify-center tems-center p-1 text-sm text-muted-foreground">
          <FileText height={15} width={15} />
        </div>
      );
    default:
      return null;
  }
};

const Notifications = () => {
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [activeFilter, setActiveFilter] = useState<FilterTab>("all");
  const [userId, setUserId] = useState<string | null>(null);
  const [busyRequestId, setBusyRequestId] = useState<string | null>(null);
  const [busyNotificationId, setBusyNotificationId] = useState<string | null>(null);
  const [isDeleteAllDialogOpen, setIsDeleteAllDialogOpen] = useState(false);
  const [isDeletingAll, setIsDeletingAll] = useState(false);
  const layoutId = useId();
  const notificationUserId = useRef<string | null>(null);
  const { refreshCounts } = useUnreadCounts();

  useEffect(() => {
    if (!isDeleteAllDialogOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isDeletingAll) setIsDeleteAllDialogOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [isDeleteAllDialogOpen, isDeletingAll]);

  useEffect(() => {
    let isMounted = true;
    const supabase = createSupabaseBrowserClient();

    const loadNotifications = async () => {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !user) {
        if (userError) console.error("Unable to load notification user:", userError);
        return;
      }

      notificationUserId.current = user.id;
      const notInterestedAuthorIds = await getNotInterestedAuthorIds(user.id);
      const { data: profileSettings, error: settingsError } = await supabase
        .from("profiles")
        .select("settings")
        .eq("id", user.id)
        .maybeSingle();
      if (settingsError) console.error("Unable to load notification settings:", settingsError);
      const notificationPreferences = getNotificationPreferences(profileSettings?.settings);
      let notificationsQuery = supabase
        .from("notifications")
        .select(
          "id, type, read, created_at, actor:profiles!notifications_actor_id_fkey(id, full_name, username, avatar_url)"
        )
        .eq("user_id", user.id)
        .neq("type", "message")
        .order("created_at", { ascending: false });
      if (notInterestedAuthorIds.length > 0) {
        notificationsQuery = notificationsQuery.not("actor_id", "in", `(${notInterestedAuthorIds.join(",")})`);
      }
      const { data, error } = await notificationsQuery;

      if (error) {
        console.error("Unable to load notifications:", error);
        return;
      }

      const { data: requests, error: requestsError } = await supabase
        .from("follow_requests")
        .select("id, requester_id, created_at")
        .eq("target_id", user.id)
        .eq("status", "pending")
        .order("created_at", { ascending: false });

      if (requestsError) {
        console.error("Unable to load follow request notifications:", requestsError);
        toast.error("Unable to load follow requests", getErrorMessage(requestsError, "Please try again."));
        return;
      }

      const requesterIds = [...new Set((requests ?? []).map((request) => request.requester_id))];
      const { data: requesterProfiles, error: requesterProfilesError } = requesterIds.length
        ? await supabase
          .from("profiles")
          .select("id, full_name, username, avatar_url")
          .in("id", requesterIds)
        : { data: [], error: null };

      if (requesterProfilesError) {
        console.error("Unable to load follow request profiles:", requesterProfilesError);
        toast.error("Unable to load follow requests", getErrorMessage(requesterProfilesError, "Please try again."));
        return;
      }

      if (isMounted) {
        setUserId(user.id);
        const activityNotifications = (data as NotificationRecord[])
          .filter((record) => (
            record.type !== "message"
            && isNotificationEnabled(record.type, notificationPreferences)
          ))
          .map(mapNotification);
        const profilesById = new Map((requesterProfiles ?? []).map((profile) => [profile.id, profile]));
        const requestNotifications: NotificationItem[] = (requests as FollowRequestRecord[] ?? []).map((request) => {
          const profile = profilesById.get(request.requester_id);
          const name = profile?.full_name || profile?.username || "Echo user";
          return {
            id: `follow-request:${request.id}`,
            type: "follow_request",
            followRequestId: request.id,
            requesterId: request.requester_id,
            user: {
              id: request.requester_id,
              name,
              username: profile?.username ?? undefined,
              initials: name.slice(0, 2).toUpperCase(),
              avatar: profile?.avatar_url ?? undefined,
            },
            actionText: notificationActionText.follow_request,
            time: formatNotificationTime(request.created_at),
            isUnread: true,
            createdAt: request.created_at,
          };
        });

        setNotifications([...activityNotifications, ...requestNotifications]
          .sort((left, right) => new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime()));
      }
    };

    const channel = supabase
      .channel("notifications:current")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "notifications" }, (payload) => {
        if (payload.new.user_id === notificationUserId.current) void loadNotifications();
      })
      .subscribe();

    let followRequestChannel: ReturnType<typeof supabase.channel> | undefined;
    void loadNotifications().then(() => {
      const currentUserId = notificationUserId.current;
      if (!currentUserId || !isMounted) return;

      followRequestChannel = supabase
        .channel(`follow-requests:${currentUserId}`)
        .on("postgres_changes", { event: "*", schema: "public", table: "follow_requests" }, (payload) => {
          const newTargetId = (payload.new as { target_id?: string }).target_id;
          const oldTargetId = (payload.old as { target_id?: string }).target_id;
          if (newTargetId === currentUserId || oldTargetId === currentUserId) {
            void loadNotifications();
          }
        })
        .subscribe();
    });

    return () => {
      isMounted = false;
      void supabase.removeChannel(channel);
      if (followRequestChannel) void supabase.removeChannel(followRequestChannel);
    };
  }, []);

  const filterdNotifications = notifications.filter((item) => {
    switch (activeFilter) {
      case "mentions":
        return item.type === "mention";
      case "unreaded":
        return item.isUnread;
      default:
        return true;
    }
  });

  const toggleFollow = (id: string) => {
    setNotifications((prev) =>
      prev.map((item) =>
        item.id === id
          ? { ...item, followingState: !item.followingState }
          : item
      )
    );
  };

  const respondToFollowRequest = async (item: NotificationItem, accept: boolean) => {
    if (!userId || !item.followRequestId || !item.requesterId || busyRequestId) return;
    setBusyRequestId(item.followRequestId);

    try {
      const supabase = createSupabaseBrowserClient();
      if (accept) {
        const { error: followError } = await supabase
          .from("follows")
          .upsert(
            { follower_id: item.requesterId, following_id: userId },
            { onConflict: "follower_id,following_id", ignoreDuplicates: true }
          );
        if (followError) throw followError;
      }

      const { data, error } = await supabase
        .from("follow_requests")
        .update({ status: accept ? "accepted" : "declined" })
        .eq("id", item.followRequestId)
        .eq("target_id", userId)
        .eq("status", "pending")
        .select("id");
      if (error) throw error;
      if (!data?.length) throw new Error("This follow request is no longer pending.");

      setNotifications((current) => current.filter((notification) => notification.followRequestId !== item.followRequestId));
      toast.success(accept ? "Follow request accepted" : "Follow request declined");
    } catch (error) {
      console.error("Unable to respond to follow request:", error);
      toast.error("Unable to update follow request", getErrorMessage(error, "Please try again."));
    } finally {
      setBusyRequestId(null);
    }
  };

  const markAllAsRead = async () => {
    if (!userId || !notifications.some((item) => (
      item.isUnread && item.type !== "follow_request" && item.type !== "message"
    ))) return;

    const supabase = createSupabaseBrowserClient();
    const { error } = await supabase
      .from("notifications")
      .update({ read: true })
      .eq("user_id", userId)
      .eq("read", false)
      .neq("type", "message");

    if (error) {
      console.error("Unable to mark notifications as read:", error);
      return;
    }

    setNotifications((prev) =>
      prev.map((item) => (
        item.type === "follow_request" || item.type === "message"
          ? item
          : { ...item, isUnread: false }
      ))
    );
    refreshSidebarCounts();
  };

  const refreshSidebarCounts = () => {
    void refreshCounts().catch((error: unknown) => {
      console.error("Unable to refresh unread counts:", error);
      toast.error("Unable to refresh unread counts", getErrorMessage(error, "Please try again."));
    });
  };

  const toggleNotificationRead = async (item: NotificationItem) => {
    if (!userId || busyNotificationId || item.type === "follow_request" || item.type === "message") return;
    setBusyNotificationId(item.id);
    const read = item.isUnread;

    try {
      const { data, error } = await createSupabaseBrowserClient()
        .from("notifications")
        .update({ read })
        .eq("id", item.id)
        .eq("user_id", userId)
        .select("id");
      if (error) throw error;
      if (!data?.length) throw new Error("This notification is no longer available.");

      setNotifications((current) => current.map((notification) => (
        notification.id === item.id
          ? { ...notification, isUnread: !read }
          : notification
      )));
      toast.success(read ? "Notification marked as read" : "Notification marked as unread");
      refreshSidebarCounts();
    } catch (error) {
      console.error("Unable to update notification:", error);
      toast.error("Unable to update notification", getErrorMessage(error, "Please try again."));
    } finally {
      setBusyNotificationId(null);
    }
  };

  const deleteNotification = async (item: NotificationItem) => {
    if (!userId || busyNotificationId || item.type === "follow_request" || item.type === "message") return;
    setBusyNotificationId(item.id);

    try {
      const { data, error } = await createSupabaseBrowserClient()
        .from("notifications")
        .delete()
        .eq("id", item.id)
        .eq("user_id", userId)
        .select("id");
      if (error) throw error;
      if (!data?.length) throw new Error("This notification is no longer available.");

      setNotifications((current) => current.filter((notification) => notification.id !== item.id));
      toast.success("Notification deleted");
      refreshSidebarCounts();
    } catch (error) {
      console.error("Unable to delete notification:", error);
      toast.error("Unable to delete notification", getErrorMessage(error, "Please try again."));
    } finally {
      setBusyNotificationId(null);
    }
  };

  const deleteAllNotifications = async () => {
    if (!userId || isDeletingAll) return;
    setIsDeletingAll(true);

    try {
      const { error } = await createSupabaseBrowserClient()
        .from("notifications")
        .delete()
        .eq("user_id", userId);
      if (error) throw error;

      setNotifications((current) => current.filter((item) => item.type === "follow_request"));
      setIsDeleteAllDialogOpen(false);
      toast.success(
        "Notifications deleted",
        "Activity notifications were permanently deleted. Pending follow requests remain."
      );
      refreshSidebarCounts();
    } catch (error) {
      console.error("Unable to delete notifications:", error);
      toast.error("Unable to delete notifications", getErrorMessage(error, "Please try again."));
    } finally {
      setIsDeletingAll(false);
    }
  };

  return (
    <>
      <div className="flex flex-col justify-center items-center py-10 px-4">
        <div className="max-w-168.75 w-full flex flex-col gap-8">
          <div className="flex justify-between items-center">
            <div className="flex flex-col">
              <span className="text-xl font-bold">Notifications</span>
              <span className="text-xs text-muted-foreground">3 unreaded</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={!userId || isDeletingAll}
                onClick={() => setIsDeleteAllDialogOpen(true)}
                className="rounded-none border border-neutral-800 bg-neutral-950 px-3 py-1.5 text-xs text-neutral-300 transition-colors hover:bg-neutral-900 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Delete all
              </button>
              <button onClick={() => void markAllAsRead()} className="text-xs text-muted-foreground transition-all duration-300 hover:bg-muted p-1 rounded-xs">
                Mark all as read
              </button>
            </div>
          </div>
          <div className="flex rounded-2xl p-1 border border-muted w-fit gap-1 bg-background">
            {(["all", "unreaded", "mentions"] as FilterTab[]).map((tab) => {
              const isActive = activeFilter === tab;
              return (
                <button
                  key={tab}
                  onClick={() => setActiveFilter(tab)}
                  className={twMerge(
                    "relative text-sm px-3 py-1 rounded-xl transition-colors duration-200 capitalize select-none font-medium z-10",
                    isActive ? "text-primary-foreground" : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <span className="relative z-10">
                    {tab === "unreaded" ? "Unread" : tab}
                  </span>

                  {isActive && (
                    <motion.div
                      layoutId={`active-pill-${layoutId}`}
                      className="absolute inset-0 bg-foreground rounded-xl z-0"
                      transition={{
                        type: "spring",
                        stiffness: 380,
                        damping: 30,
                      }}
                    />
                  )}
                </button>
              );
            })}
          </div>
          <div className="flex flex-col w-full border border-muted divide-y divide-border">
            <AnimatePresence mode="popLayout">
              {filterdNotifications.length === 0 ? (
                <div className="p-4 text-sm text-muted-foreground">
                  There are no notifications yet.
                </div>
              ) : (
                filterdNotifications.map((item) => {
                  const profileHref = getProfileHref(item.user.username);
                  const avatar = (
                    <Avatar className="h-8 w-8">
                      {item.user.avatar ? <AvatarImage src={item.user.avatar} /> : null}
                      <AvatarFallback>{item.user.name.slice(0, 2).toUpperCase()}</AvatarFallback>
                    </Avatar>
                  );
                  const name = (
                    <UserNameWithBadge
                      userId={item.user.id}
                      username={item.user.username}
                      name={item.user.name}
                    />
                  );

                  return (
                  <motion.div
                    key={item.id}
                    layout
                    initial={{ opacity: 0, y: 10, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.15 } }}
                    transition={{ duration: 0.25, ease: "easeOut" }}
                    className={twMerge(
                      "flex flex-row justify-between w-full p-4 items-center transition-colors",
                      item.isUnread ? "bg-neutral-900/75" : "bg-neutral-950"
                    )}
                  >
                    <div className="flex flex-row gap-2 items-center">
                      {profileHref
                        ? <Link href={profileHref} aria-label={`View ${item.user.name}'s profile`}>{avatar}</Link>
                        : avatar}
                      <div className="flex-col text-sm">
                        <div className="flex gap-1 items-center">
                          {profileHref
                            ? <Link href={profileHref} className="hover:underline">{name}</Link>
                            : name}
                          <span className="text-muted-foreground text-xs">{item.actionText}</span>
                        </div>
                        {item.commentOrSnippet ? (
                          <div className="text-xs text-muted-foreground">{item.commentOrSnippet}</div>
                        ) : null}
                        <div className="text-xs text-muted-foreground text-[11px] font-light">{item.time}</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {item.type !== "follow_request" && item.type !== "message" ? (
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <button
                              type="button"
                              aria-label="Notification actions"
                              onClick={(event) => event.stopPropagation()}
                              className="flex size-8 items-center justify-center rounded-none border border-transparent text-neutral-400 transition-colors hover:border-neutral-800 hover:bg-neutral-900 hover:text-neutral-100 focus-visible:border-neutral-700 focus-visible:outline-none"
                            >
                              <MoreVertical className="size-4" />
                            </button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent
                            align="end"
                            onClick={(event) => event.stopPropagation()}
                            className="w-48 rounded-none border border-neutral-800 bg-neutral-950 text-neutral-100"
                          >
                            <DropdownMenuItem
                              disabled={busyNotificationId !== null || isDeletingAll}
                              onSelect={(event) => {
                                event.stopPropagation();
                                void toggleNotificationRead(item);
                              }}
                              className="justify-between rounded-none"
                            >
                              {item.isUnread ? "Mark as read" : "Mark as unread"}
                              <Check className="size-4" />
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              variant="destructive"
                              disabled={busyNotificationId !== null || isDeletingAll}
                              onSelect={(event) => {
                                event.stopPropagation();
                                void deleteNotification(item);
                              }}
                              className="justify-between rounded-none"
                            >
                              Delete notification
                              <Trash2 className="size-4" />
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      ) : null}
                      <ReturnedElement
                        item={item}
                        onToggleFollow={toggleFollow}
                        onRespondToFollowRequest={(request, accept) => void respondToFollowRequest(request, accept)}
                        busyRequestId={busyRequestId}
                      />
                    </div>
                  </motion.div>
                  );
                })
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>

      {isDeleteAllDialogOpen ? (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !isDeletingAll) {
              setIsDeleteAllDialogOpen(false);
            }
          }}
        >
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-all-notifications-title"
            aria-describedby="delete-all-notifications-description"
            className="w-full max-w-sm rounded-none border border-neutral-800 bg-neutral-950 p-5 text-neutral-100 shadow-2xl"
          >
            <h2 id="delete-all-notifications-title" className="text-base font-semibold">
              Delete all notifications?
            </h2>
            <p id="delete-all-notifications-description" className="mt-2 text-sm text-neutral-400">
              This permanently deletes your activity notifications. Pending follow requests remain so you can still respond to them.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={isDeletingAll}
                onClick={() => setIsDeleteAllDialogOpen(false)}
                className="rounded-none border border-neutral-800 bg-neutral-900/50 px-3 py-2 text-sm text-neutral-200 hover:bg-neutral-900 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeletingAll}
                onClick={() => void deleteAllNotifications()}
                className="rounded-none border border-red-900/80 bg-red-950 px-3 py-2 text-sm font-medium text-red-100 hover:bg-red-900 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isDeletingAll ? "Deleting…" : "Delete all"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
};

export default Notifications;