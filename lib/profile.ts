export function getProfileHref(username: string | null | undefined): string | null {
    const normalizedUsername = username?.trim().replace(/^@/, "");
    if (!normalizedUsername) return null;

    return `/profile/${encodeURIComponent(normalizedUsername)}`;
}
