const HASHTAG_PATTERN = /(^|[^A-Za-z0-9_])#([A-Za-z0-9_]+)/g;

export function normalizeHashtag(value: string) {
    return value
        .trim()
        .replace(/^#/, "")
        .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
        .replace(/([A-Z])([A-Z][a-z])/g, "$1_$2")
        .replace(/[^A-Za-z0-9]+/g, "_")
        .replace(/^_+|_+$/g, "")
        .toLowerCase();
}

export function extractHashtags(text: string) {
    return Array.from(text.matchAll(HASHTAG_PATTERN), (match) => match[2]);
}

export function formatHashtagLabel(value: string) {
    const words = normalizeHashtag(value).split("_").filter(Boolean);

    return words
        .map((word, index) => {
            if (word === "ui") return "UI";
            return index === 0 ? word[0].toUpperCase() + word.slice(1) : word;
        })
        .join(" ");
}
