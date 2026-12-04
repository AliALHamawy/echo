
import { Search, TrendingUp } from "lucide-react"
import { AvatarFallback, Avatar } from "@/components/ui/avatar"
import { useTrendingTopics } from "@/hooks/useTrendingTopics"

interface SearchTopicsProps {
    recentSearches?: string[]
    onSelect?: (query: string) => void
}

const SearchTopics = ({ recentSearches = [], onSelect }: SearchTopicsProps) => {
    const { topics, isLoading, error } = useTrendingTopics()

    return (
        <>
            <div className="flex flex-col w-full items-start gap-2">
                <div className="flex items-center  text-xs">
                    <Search size={14} className="mr-2" />
                    Last search
                </div>
                {recentSearches.length > 0 ? (
                    <div className="flex flex-wrap gap-1 items-center w-full">
                        {recentSearches.map((search) => (
                            <button
                                key={search}
                                type="button"
                                onClick={() => onSelect?.(search)}
                                className="border text-xs p-1 h-fit border-border rounded-none bg-muted-foreground/10 hover:bg-muted-foreground/20"
                            >
                                {search}
                            </button>
                        ))}
                    </div>
                ) : <p className="text-xs text-muted-foreground">No recent searches.</p>}
            </div>
            <div className="flex flex-col gap-4 w-full items-start">
                <div className="flex items-center text-xs">
                    <TrendingUp size={14} className="mr-2" />
                    Trending topics
                </div>
                {isLoading ? (
                    <p className="text-xs text-muted-foreground">Loading topics...</p>
                ) : error ? (
                    <p role="alert" className="text-xs text-destructive">{error}</p>
                ) : topics.length === 0 ? (
                    <p className="text-xs text-muted-foreground">
                        No trending topics yet. Add a #hashtag to a public post to start one.
                    </p>
                ) : (
                    <div className="flex flex-col gap-2 w-full items-start">
                        {topics.map((topic) => (
                            <button
                                type="button"
                                className="flex gap-2 items-center text-left"
                                key={topic.id}
                                onClick={() => onSelect?.(`#${topic.tag}`)}
                            >
                                <Avatar>
                                    <AvatarFallback className="text-xl bg-muted-foreground/20">#</AvatarFallback>
                                </Avatar>
                                <span className="flex flex-col gap-1 items-start">
                                    <span className="text-primary text-md">#{topic.tag}</span>
                                    <span className="text-muted-foreground text-xs">Trending</span>
                                </span>
                            </button>
                        ))}
                    </div>
                )}
            </div>
        </>
    )
}

export default SearchTopics