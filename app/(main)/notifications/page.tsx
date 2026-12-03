'use client'
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { createSupabaseBrowserClient } from "@/lib/supabase";
import { getNotInterestedAuthorIds } from "@/lib/preferences";
import { getNotificationPreferences, isNotificationEnabled } from "@/lib/notification-preferences";
import { getErrorMessage } from "@/lib/posts";
import { toast } from "@/lib/toast";
import { AtSign, FileText, Heart, MessageSquare } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { twMerge } from "tailwind-merge";
import { AnimatePresence, motion } from "framer-motion";
import UserNameWithBadge from "@/components/myComponents/UserNameWithBadge";

export type NotificationType = "follow" | "follow_request" | "message" | "comment" | "mention" | "like" | "post";

export interface NotificationItem {
  id: string;
  type: NotificationType;
  user: {
    id?: string;
    name: string;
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
  const layoutId = useId();
  const notificationUserId = useRef<string | null>(null);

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
          .filter((record) => isNotificationEnabled(record.type, notificationPreferences))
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
    if (!userId || !notifications.some((item) => item.isUnread && item.type !== "follow_request")) return;

    const supabase = createSupabaseBrowserClient();
    const { error } = await supabase
      .from("notifications")
      .update({ read: true })
      .eq("user_id", userId)
      .eq("read", false);

    if (error) {
      console.error("Unable to mark notifications as read:", error);
      return;
    }

    setNotifications((prev) =>
      prev.map((item) => item.type === "follow_request" ? item : { ...item, isUnread: false })
    );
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
            <button onClick={() => void markAllAsRead()} className="text-xs text-muted-foreground transition-all duration-300 hover:bg-muted p-1 rounded-xs">
              Mark all as read
            </button>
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
                filterdNotifications.map((item) => (
                  <motion.div
                    key={item.id}
                    layout
                    initial={{ opacity: 0, y: 10, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.15 } }}
                    transition={{ duration: 0.25, ease: "easeOut" }}
                    className={twMerge(
                      "flex flex-row justify-between w-full p-4 items-center",
                      item.isUnread ? "bg-muted/20" : "bg-background"
                    )}
                  >
                    <div className="flex flex-row gap-2 items-center">
                      <Avatar className="h-8 w-8">
                        {item.user.avatar ? <AvatarImage src={item.user.avatar} /> : null}
                        <AvatarFallback>{item.user.name.slice(0, 2).toUpperCase()}</AvatarFallback>
                      </Avatar>
                      <div className="flex-col text-sm">
                        <div className="flex gap-1 items-center">
                          <UserNameWithBadge userId={item.user.id} name={item.user.name} />
                          <span className="text-muted-foreground text-xs">{item.actionText}</span>
                        </div>
                        {item.commentOrSnippet ? (
                          <div className="text-xs text-muted-foreground">{item.commentOrSnippet}</div>
                        ) : null}
                        <div className="text-xs text-muted-foreground text-[11px] font-light">{item.time}</div>
                      </div>
                    </div>
                    <ReturnedElement
                      item={item}
                      onToggleFollow={toggleFollow}
                      onRespondToFollowRequest={(request, accept) => void respondToFollowRequest(request, accept)}
                      busyRequestId={busyRequestId}
                    />
                  </motion.div>
                ))
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </>
  );
};

export default Notifications;