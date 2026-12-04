import Link from "next/link"
import type { ReactNode } from "react"
import { normalizeHashtag } from "@/lib/hashtags"
import { getProfileHref } from "@/lib/profile"

const TOKEN_PATTERN = /(https?:\/\/[^\s<>"']+)|(^|[\s([{/-])([@#][a-zA-Z0-9_]+)/gi

function splitUrlTrailingPunctuation(url: string) {
    let end = url.length
    while (/[.,!?;:]/.test(url[end - 1] ?? "")) end -= 1

    for (const [closing, opening] of [[")", "("], ["]", "["], ["}", "{"]] as const) {
        while (url[end - 1] === closing) {
            const prefix = url.slice(0, end)
            const openingCount = [...prefix].filter((character) => character === opening).length
            const closingCount = [...prefix].filter((character) => character === closing).length
            if (closingCount <= openingCount) break
            end -= 1
        }
    }

    return [url.slice(0, end), url.slice(end)] as const
}

export function formatPostContent(text: string): ReactNode {
    const parts: ReactNode[] = []
    let lastIndex = 0
    let match: RegExpExecArray | null
    let key = 0
    TOKEN_PATTERN.lastIndex = 0

    while ((match = TOKEN_PATTERN.exec(text)) !== null) {
        const url = match[1]
        const prefix = match[2] ?? ""
        const token = url ?? match[3] ?? ""
        const tokenStart = match.index + prefix.length
        parts.push(text.slice(lastIndex, tokenStart))

        if (url) {
            const [href, trailingPunctuation] = splitUrlTrailingPunctuation(url)
            parts.push(
                <a
                    key={`${href}-${key++}`}
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-blue-400 hover:text-blue-300 hover:underline break-all"
                    onClick={(event) => event.stopPropagation()}
                >
                    {href}
                </a>,
                trailingPunctuation
            )
        } else if (token.startsWith("@")) {
            const profileHref = getProfileHref(token.slice(1))
            parts.push(profileHref
                ? (
                    <Link
                        key={`${token}-${key++}`}
                        href={profileHref}
                        className="text-blue-500 hover:underline"
                    >
                        {token}
                    </Link>
                )
                : token)
        } else {
            const hashtag = normalizeHashtag(token)
            parts.push(
                <Link
                    key={`${token}-${key++}`}
                    href={`/search?q=${encodeURIComponent(`#${hashtag}`)}`}
                    className="text-blue-500 hover:underline"
                >
                    {token}
                </Link>
            )
        }

        lastIndex = tokenStart + token.length
    }

    parts.push(text.slice(lastIndex))
    return parts
}
