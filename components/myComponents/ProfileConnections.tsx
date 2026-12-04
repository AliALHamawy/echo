"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { backend } from "@/lib/backend";
import { getErrorMessage } from "@/lib/posts";
import { createSupabaseBrowserClient } from "@/lib/supabase";
import { getProfileHref } from "@/lib/profile";
import UserNameWithBadge from "./UserNameWithBadge";

type ConnectionTab = "followers" | "following";

interface ConnectionProfile {
    id: string;
    full_name: string | null;
    username: string | null;
    avatar_url: string | null;
}

interface ProfileConnectionsProps {
    profileUserId: string;
    profileUsername: string;
    initialTab: ConnectionTab;
    selectForMessage?: boolean;
}

const PAGE_SIZE = 50;

async function loadConnections(profileUserId: string, tab: ConnectionTab, offset: number) {
    const client = createSupabaseBrowserClient();
    const relationshipColumn = tab === "followers" ? "follower_id" : "following_id";
    const filterColumn = tab === "followers" ? "following_id" : "follower_id";
    const { data: relationships, error: relationshipsError } = await client
        .from("follows")
        .select("follower_id, following_id, created_at")
        .eq(filterColumn, profileUserId)
        .order("created_at", { ascending: false })
        .range(offset, offset + PAGE_SIZE - 1);
    if (relationshipsError) throw relationshipsError;

    const userIds = (relationships ?? []).map((relationship) => relationship[relationshipColumn]);
    if (userIds.length === 0) {
        return { profiles: [] as ConnectionProfile[], nextOffset: offset, hasMore: false };
    }

    const { data: profiles, error: profilesError } = await client
        .from("profiles")
        .select("id, full_name, username, avatar_url")
        .in("id", userIds);
    if (profilesError) throw profilesError;

    const profilesById = new Map((profiles ?? []).map((profile) => [profile.id, profile]));
    return {
        profiles: userIds.flatMap((id) => {
            const profile = profilesById.get(id);
            return profile ? [profile] : [];
        }),
        nextOffset: offset + (relationships ?? []).length,
        hasMore: (relationships ?? []).length === PAGE_SIZE,
    };
}

const ProfileConnections = ({ profileUserId, profileUsername, initialTab, selectForMessage = false }: ProfileConnectionsProps) => {
    const [connections, setConnections] = useState<ConnectionProfile[]>([]);
    const [nextOffset, setNextOffset] = useState(0);
    const [hasMore, setHasMore] = useState(false);
    const [isLoading, setIsLoading] = useState(true);
    const [isLoadingMore, setIsLoadingMore] = useState(false);
    const [error, setError] = useState("");
    const [loadMoreError, setLoadMoreError] = useState("");

    useEffect(() => {
        let cancelled = false;

        const loadInitialConnections = async () => {
            setIsLoading(true);
            setError("");

            try {
                const result = await loadConnections(profileUserId, initialTab, 0);
                if (cancelled) return;
                setConnections(result.profiles);
                setNextOffset(result.nextOffset);
                setHasMore(result.hasMore);
            } catch (loadError) {
                if (!cancelled) {
                    setError(getErrorMessage(loadError, `Could not load ${initialTab}.`));
                }
            } finally {
                if (!cancelled) setIsLoading(false);
            }
        };

        void loadInitialConnections();
        return () => {
            cancelled = true;
        };
    }, [initialTab, profileUserId]);

    const loadMore = async () => {
        if (isLoadingMore || !hasMore) return;
        setIsLoadingMore(true);
        setLoadMoreError("");

        try {
            const result = await loadConnections(profileUserId, initialTab, nextOffset);
            setConnections((current) => [...current, ...result.profiles]);
            setNextOffset(result.nextOffset);
            setHasMore(result.hasMore);
        } catch (loadError) {
            setLoadMoreError(getErrorMessage(loadError, `Could not load more ${initialTab}.`));
        } finally {
            setIsLoadingMore(false);
        }
    };

    const activeLabel = initialTab === "followers" ? "Followers" : "Following";
    const profileHref = `/profile/${encodeURIComponent(profileUsername)}`;
    const connectionsHref = (tab: ConnectionTab) =>
        `${profileHref}/connections?tab=${tab}${selectForMessage ? "&intent=message" : ""}`;

    return (
        <section className="w-full min-h-full bg-background text-foreground">
            <header className="flex items-center gap-3 border-b border-border px-4 py-3">
                <Link
                    href={selectForMessage ? "/messages" : profileHref}
                    aria-label={selectForMessage ? "Back to messages" : "Back to profile"}
                    className="flex h-9 w-9 items-center justify-center text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                    <ArrowLeft className="h-4 w-4" />
                </Link>
                <h1 className="text-base font-semibold">
                    {selectForMessage ? "Start a conversation" : activeLabel}
                </h1>
            </header>

            <nav aria-label="Profile connections" className="flex border-b border-border">
                {(["followers", "following"] as const).map((tab) => (
                    <Link
                        key={tab}
                        href={connectionsHref(tab)}
                        aria-current={initialTab === tab ? "page" : undefined}
                        className={`flex-1 border-b-2 px-4 py-3 text-center text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                            initialTab === tab
                                ? "border-foreground text-foreground"
                                : "border-transparent text-muted-foreground hover:text-foreground"
                        }`}
                    >
                        {tab === "followers" ? "Followers" : "Following"}
                    </Link>
                ))}
            </nav>

            {isLoading ? (
                <p className="px-4 py-6 text-sm text-muted-foreground">Loading {initialTab}...</p>
            ) : error ? (
                <p role="alert" className="px-4 py-6 text-sm text-destructive">{error}</p>
            ) : connections.length === 0 ? (
                <p className="px-4 py-6 text-sm text-muted-foreground">
                    {initialTab === "followers" ? "No followers yet." : "Not following anyone yet."}
                </p>
            ) : (
                <>
                    <ul className="divide-y divide-border/70">
                        {connections.map((connection) => {
                            const name = connection.full_name || connection.username || "Echo user";
                            const avatar = connection.avatar_url
                                ? backend.files.getURL(connection, connection.avatar_url)
                                : undefined;
                            const connectionHref = selectForMessage
                                ? `/messages/singleMessage?userId=${encodeURIComponent(connection.id)}`
                                : getProfileHref(connection.username);
                            const identity = (
                                <>
                                    <Avatar className="h-10 w-10 shrink-0">
                                        {avatar ? <AvatarImage src={avatar} alt={name} /> : null}
                                        <AvatarFallback>
                                            {name.slice(0, 2).toUpperCase()}
                                        </AvatarFallback>
                                    </Avatar>
                                    <span className="flex min-w-0 flex-col">
                                        <UserNameWithBadge
                                            userId={connection.id}
                                            username={connection.username}
                                            name={name}
                                            className="truncate text-sm font-semibold text-foreground"
                                        />
                                        <span className="truncate text-xs text-muted-foreground">
                                            @{connection.username || "account"}
                                        </span>
                                    </span>
                                </>
                            );

                            return (
                                <li key={connection.id}>
                                    {connectionHref ? (
                                        <Link
                                            href={connectionHref}
                                            aria-label={
                                                selectForMessage
                                                    ? `Start a conversation with ${name}`
                                                    : undefined
                                            }
                                            className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                        >
                                            {identity}
                                        </Link>
                                    ) : (
                                        <div className="flex items-center gap-3 px-4 py-3">
                                            {identity}
                                        </div>
                                    )}
                                </li>
                            );
                        })}
                    </ul>
                    {hasMore && (
                        <div className="px-4 py-4">
                            <button
                                type="button"
                                onClick={() => void loadMore()}
                                disabled={isLoadingMore}
                                className="text-sm font-medium text-foreground hover:underline disabled:cursor-not-allowed disabled:opacity-60"
                            >
                                {isLoadingMore ? "Loading..." : "Load more"}
                            </button>
                            {loadMoreError && (
                                <p role="alert" className="mt-2 text-sm text-destructive">{loadMoreError}</p>
                            )}
                        </div>
                    )}
                </>
            )}
        </section>
    );
};

export default ProfileConnections;
