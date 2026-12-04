"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Card } from "@/components/ui/card";
import { backend } from "@/lib/backend";
import { getErrorMessage } from "@/lib/posts";
import { createSupabaseBrowserClient } from "@/lib/supabase";
import { toast } from "@/lib/toast";
import { twMerge } from "tailwind-merge";
import { getProfileHref } from "@/lib/profile";

interface SuggestedUser {
    id: string;
    name: string;
    username: string | null;
    image: string;
    following: boolean;
    requested: boolean;
    requiresApproval: boolean;
}

const FollowingCard = () => {
    const [users, setUsers] = useState<SuggestedUser[]>([]);
    const [viewerId, setViewerId] = useState<string | null>(null);
    const [pendingUserIds, setPendingUserIds] = useState<Set<string>>(new Set());
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        let cancelled = false;

        const loadSuggestions = async () => {
            setIsLoading(true);
            setError("");

            try {
                const client = createSupabaseBrowserClient();
                const { data: { user }, error: authError } = await client.auth.getUser();
                if (authError) throw authError;

                if (!user) {
                    if (!cancelled) {
                        setViewerId(null);
                        setUsers([]);
                    }
                    return;
                }

                const { data: profiles, error: profilesError } = await client
                    .from("profiles")
                    .select("id, full_name, username, avatar_url, follow_requests")
                    .neq("id", user.id)
                    .order("created_at", { ascending: false })
                    .limit(20);
                if (profilesError) throw profilesError;

                const profileIds = (profiles ?? []).map((profile) => profile.id);
                let followingIds = new Set<string>();
                let requestedIds = new Set<string>();

                if (profileIds.length > 0) {
                    const [
                        { data: follows, error: followsError },
                        { data: requests, error: requestsError },
                    ] = await Promise.all([
                        client
                            .from("follows")
                            .select("following_id")
                            .eq("follower_id", user.id)
                            .in("following_id", profileIds),
                        client
                            .from("follow_requests")
                            .select("target_id")
                            .eq("requester_id", user.id)
                            .eq("status", "pending")
                            .in("target_id", profileIds),
                    ]);
                    if (followsError) throw followsError;
                    if (requestsError) throw requestsError;
                    followingIds = new Set((follows ?? []).map((follow) => follow.following_id));
                    requestedIds = new Set((requests ?? []).map((request) => request.target_id));
                }

                if (cancelled) return;

                setViewerId(user.id);
                setUsers((profiles ?? []).slice(0, 3).map((profile) => ({
                    id: profile.id,
                    name: profile.full_name || profile.username || "Echo user",
                    username: profile.username,
                    image: profile.avatar_url
                        ? backend.files.getURL(profile, profile.avatar_url)
                        : "",
                    following: followingIds.has(profile.id),
                    requested: requestedIds.has(profile.id),
                    requiresApproval: profile.follow_requests === "approval",
                })));
            } catch (loadError) {
                if (!cancelled) {
                    setError(getErrorMessage(loadError, "Could not load suggested connections."));
                }
            } finally {
                if (!cancelled) setIsLoading(false);
            }
        };

        void loadSuggestions();
        return () => {
            cancelled = true;
        };
    }, []);

    const toggleFollow = async (target: SuggestedUser) => {
        if (!viewerId || pendingUserIds.has(target.id)) return;

        const cancelRequest = target.requested;
        const shouldRequest = !target.following && !cancelRequest && target.requiresApproval;
        setUsers((current) => current.map((user) => (
            user.id === target.id
                ? {
                    ...user,
                following: target.following ? false : target.requested ? false : !shouldRequest,
                    requested: shouldRequest,
                }
                : user
        )));
        setPendingUserIds((current) => new Set(current).add(target.id));

        try {
            const client = createSupabaseBrowserClient();
            if (target.following) {
                const { error: deleteError } = await client
                    .from("follows")
                    .delete()
                    .eq("follower_id", viewerId)
                    .eq("following_id", target.id);
                if (deleteError) throw deleteError;
            } else if (cancelRequest) {
                const { error: deleteError } = await client
                    .from("follow_requests")
                    .delete()
                    .eq("requester_id", viewerId)
                    .eq("target_id", target.id)
                    .eq("status", "pending");
                if (deleteError) throw deleteError;
            } else if (shouldRequest) {
                const { error: requestError } = await client
                    .from("follow_requests")
                    .insert({ requester_id: viewerId, target_id: target.id });
                if (requestError) throw requestError;
            } else {
                await backend.collection("follows").create({
                    follower: viewerId,
                    following: target.id,
                });
            }
        } catch (toggleError) {
            setUsers((current) => current.map((user) => (
                user.id === target.id
                    ? { ...user, following: target.following, requested: target.requested }
                    : user
            )));
            const action = target.following ? "unfollow" : "follow";
            toast.error(
                `Failed to ${action}`,
                getErrorMessage(toggleError, `Could not ${action} this person. Please try again.`)
            );
        } finally {
            setPendingUserIds((current) => {
                const next = new Set(current);
                next.delete(target.id);
                return next;
            });
        }
    };

    return (
        <Card className="rounded-xl bg-background border overflow-hidden w-full max-w-sm p-0 gap-0">
            <div className="flex items-center px-3.5 py-2 border-b uppercase text-[11px] font-semibold text-muted-foreground select-none">
                Suggested connections
            </div>

            {isLoading ? (
                <p className="px-3.5 py-4 text-xs text-muted-foreground">Loading people...</p>
            ) : error && users.length === 0 ? (
                <p role="alert" className="px-3.5 py-4 text-xs text-destructive">{error}</p>
            ) : users.length === 0 ? (
                <p className="px-3.5 py-4 text-xs text-muted-foreground">No connections to suggest yet.</p>
            ) : (
                <>
                    <ul className="flex flex-col divide-y divide-border/50 m-0 p-0 pt-1">
                        {users.map((user) => {
                            const profileHref = getProfileHref(user.username);
                            const identity = (
                                <>
                                    <Avatar className="h-8 w-8 shrink-0">
                                        {user.image ? <AvatarImage src={user.image} alt={user.name} /> : null}
                                        <AvatarFallback className="text-[11px] font-semibold">
                                            {user.name
                                                .split(" ")
                                                .map((part) => part[0])
                                                .join("")
                                                .toUpperCase()}
                                        </AvatarFallback>
                                    </Avatar>
                                    <span className="flex min-w-0 flex-col justify-center">
                                        <span className="truncate text-xs font-semibold text-foreground leading-tight">
                                            {user.name}
                                        </span>
                                        <span className="truncate text-[11px] text-muted-foreground leading-tight">
                                            @{user.username || "account"}
                                        </span>
                                    </span>
                                </>
                            );

                            return (
                                <li
                                    key={user.id}
                                    className="flex items-center justify-between px-3.5 py-3 w-full hover:bg-muted/30 transition-colors"
                                >
                                    {profileHref ? (
                                        <Link
                                            href={profileHref}
                                            title={`View ${user.name}'s profile`}
                                            className="flex min-w-0 items-center gap-2.5"
                                        >
                                            {identity}
                                        </Link>
                                    ) : (
                                        <div className="flex min-w-0 items-center gap-2.5">{identity}</div>
                                    )}

                                    <button
                                        type="button"
                                        aria-pressed={user.following}
                                        aria-busy={pendingUserIds.has(user.id)}
                                        disabled={pendingUserIds.has(user.id)}
                                        onClick={() => void toggleFollow(user)}
                                        className={twMerge(
                                            "px-3.5 py-1 rounded-full text-xs font-medium transition-all duration-200 select-none shrink-0 border-0 disabled:cursor-not-allowed disabled:opacity-60",
                                            user.following || user.requested
                                                ? "bg-secondary text-secondary-foreground hover:bg-secondary/80"
                                                : "bg-transparent text-foreground hover:bg-accent"
                                        )}
                                    >
                                        {user.following ? "Following" : user.requested ? "Request sent" : "Follow"}
                                    </button>
                                </li>
                            );
                        })}
                    </ul>
                    {error && <p role="alert" className="px-3.5 pb-3 text-xs text-destructive">{error}</p>}
                </>
            )}
        </Card>
    );
};

export default FollowingCard;
