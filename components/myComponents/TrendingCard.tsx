"use client";

import Link from "next/link";
import { Card } from "@/components/ui/card";
import { TrendingUp } from "lucide-react";
import { useTrendingTopics } from "@/hooks/useTrendingTopics";

const TrendingCard = () => {
    const { topics, isLoading, error } = useTrendingTopics();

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
