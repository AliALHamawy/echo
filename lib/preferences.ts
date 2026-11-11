import { createSupabaseBrowserClient } from "@/lib/supabase"

export type PreferenceStatus = "interested" | "not_interested"

function toError(error: unknown, fallback: string): Error {
    if (error instanceof Error && error.message) return error
    if (typeof error === "string" && error.length > 0) return new Error(error)
    if (error && typeof error === "object") {
        const message = (error as { message?: unknown }).message
        if (typeof message === "string" && message.length > 0) return new Error(message)
    }
    return new Error(fallback)
}

export async function setAuthorPreference(
    userId: string,
    targetAuthorId: string,
    preferenceStatus: PreferenceStatus
) {
    const { error } = await createSupabaseBrowserClient()
        .from("user_preferences")
        .upsert(
            {
                user_id: userId,
                target_author_id: targetAuthorId,
                preference_status: preferenceStatus,
            },
            { onConflict: "user_id,target_author_id" }
        )

    if (error) throw toError(error, "Unable to save your preference.")
}

export async function getNotInterestedAuthorIds(userId?: string) {
    if (!userId) return []

    const client = createSupabaseBrowserClient()
    let query = client
        .from("user_preferences")
        .select("target_author_id")
        .eq("preference_status", "not_interested")

    if (userId) query = query.eq("user_id", userId)

    const { data, error } = await query
    if (error) throw toError(error, "Unable to load your preferences.")
    if (!Array.isArray(data)) return []
    return data
        .map((preference) => preference?.target_author_id)
        .filter((targetAuthorId): targetAuthorId is string => typeof targetAuthorId === "string" && targetAuthorId.length > 0)
}
