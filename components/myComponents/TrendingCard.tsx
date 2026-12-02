"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import { TrendingUp } from "lucide-react";
import { getErrorMessage } from "@/lib/posts";
import { extractHashtags, formatHashtagLabel, normalizeHashtag } from "@/lib/hashtags";
import { createSupabaseBrowserClient } from "@/lib/supabase";

interface TrendingTopic {
    id: string;
    tag: string;
    title: string;
    postCount: number;
}

const TrendingCard = () => {
    const [topics, setTopics] = useState<TrendingTopic[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        let cancelled = false;

        const loadTopics = async () => {
            setIsLoading(true);
            setError("");

            try {
                const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
                const client = createSupabaseBrowserClient();
                const { data: { user }, error: authError } = await client.auth.getUser();
                if (authError) throw authError;
                if (!user) throw new Error("Sign in to view trending topics.");
                const { data: viewer, error: viewerError } = await client
                    .from("profiles")
                    .select("country_region")
                    .eq("id", user.id)
                    .maybeSingle();
                if (viewerError) throw viewerError;

                const { data, error: queryError } = await client
                    .from("posts")
                    .select("content, author:profiles!posts_author_id_fkey(country_region)")
                    .eq("visibility", "public")
                    .gte("created_at", since)
                    .limit(1000);
                if (queryError) throw queryError;

                const counts = new Map<string, { tag: string; count: number }>();
                for (const post of data ?? []) {
                    const author = Array.isArray(post.author) ? post.author[0] : post.author;
                    if (
                        viewer?.country_region
                        && author?.country_region !== viewer.country_region
                    ) continue;

                    const tagsInPost = new Set(
                        extractHashtags(post.content ?? "")
                            .map(normalizeHashtag)
                            .filter(Boolean)
                    );

                    for (const tag of tagsInPost) {
                        const current = counts.get(tag);
                        counts.set(tag, { tag, count: (current?.count ?? 0) + 1 });
                    }
                }

                if (cancelled) return;

                setTopics(
                    [...counts.entries()]
                        .map(([id, topic]) => ({
                            id,
                            tag: topic.tag,
                            title: formatHashtagLabel(topic.tag),
                            postCount: topic.count,
                        }))
                        .sort((left, right) => (
                            right.postCount - left.postCount || left.title.localeCompare(right.title)
                        ))
                        .slice(0, 4)
                );
            } catch (loadError) {
                if (!cancelled) {
                    setError(getErrorMessage(loadError, "Could not load trending topics."));
                }
            } finally {
                if (!cancelled) setIsLoading(false);
            }
        };

        void loadTopics();
        return () => {
            cancelled = true;
        };
    }, []);

    return (
        <Card className="rounded-xl bg-background border overflow-hidden w-full max-w-sm p-0 gap-0">
            <div className="flex items-center px-3.5 py-2 border-b uppercase text-[11px] font-semibold text-muted-foreground select-none">
                <TrendingUp size={14} className="mr-2" />
                Trending topics
            </div>

            {isLoading ? (
                <p className="px-3.5 py-4 text-xs text-muted-foreground">Loading topics...</p>
            ) : error ? (
                <p role="alert" className="px-3.5 py-4 text-xs text-destructive">{error}</p>
            ) : topics.length === 0 ? (
                <p className="px-3.5 py-4 text-xs text-muted-foreground">
                    No trending topics yet. Add a #hashtag to a public post to start one.
                </p>
            ) : (
                <ul className="flex flex-col divide-y divide-border/50 m-0 p-0 pt-1">
                    {topics.map((topic, index) => (
                        <li key={topic.id} className="w-full hover:bg-muted/30 transition-colors">
                            <Link
                                href={`/search?q=${encodeURIComponent(`#${topic.tag}`)}`}
                                aria-label={`Search public posts tagged ${topic.title}`}
                                className="flex items-center gap-4 px-3.5 py-3"
                            >
                                <span className="text-muted-foreground">
                                    {String(index + 1).padStart(2, "0")}
                                </span>
                                <span className="flex min-w-0 flex-col justify-center">
                                    <span className="truncate text-xs font-semibold text-foreground leading-tight">
                                        {topic.title}
                                    </span>
                                    <span className="text-[11px] text-muted-foreground leading-tight">
                                        {new Intl.NumberFormat("en").format(topic.postCount)}{" "}
                                        {topic.postCount === 1 ? "post" : "posts"}
                                    </span>
                                </span>
                            </Link>
                        </li>
                    ))}
                </ul>
            )}
        </Card>
    );
};

export default TrendingCard;
