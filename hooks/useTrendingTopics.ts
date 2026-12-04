"use client";

import { useEffect, useState } from "react";
import { extractHashtags, formatHashtagLabel, normalizeHashtag } from "@/lib/hashtags";
import { getErrorMessage } from "@/lib/posts";
import { createSupabaseBrowserClient } from "@/lib/supabase";

export interface TrendingTopic {
    id: string;
    tag: string;
    title: string;
    postCount: number;
}

export function useTrendingTopics() {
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

    return { topics, isLoading, error };
}
