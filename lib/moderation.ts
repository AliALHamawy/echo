import { createSupabaseBrowserClient } from "@/lib/supabase"

export async function reportPost(reporterId: string, postId: string, reason: string) {
    const { error } = await createSupabaseBrowserClient()
        .from("reports")
        .insert({
            reporter_id: reporterId,
            reported_post_id: postId,
            reason,
        })

    if (error) throw new Error(error.message || "Unable to submit this report.")
}
