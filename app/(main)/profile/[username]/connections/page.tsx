import ProfileConnections from "@/components/myComponents/ProfileConnections";
import { notFound } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase-server";

interface ProfileConnectionsRouteProps {
    params: Promise<{ username: string }>;
    searchParams: Promise<{ tab?: string | string[]; intent?: string | string[] }>;
}

const ProfileConnectionsRoute = async ({
    params,
    searchParams,
}: ProfileConnectionsRouteProps) => {
    const [{ username }, { tab, intent }] = await Promise.all([params, searchParams]);
    const supabase = await createSupabaseServerClient();
    const { data: profile, error } = await supabase
        .from("profiles")
        .select("id, username")
        .eq("username", username)
        .maybeSingle();

    if (error) throw error;
    if (!profile?.id || !profile.username) notFound();

    const initialTab = tab === "following" ? "following" : "followers";
    const selectForMessage = intent === "message";

    return (
        <ProfileConnections
            key={`${initialTab}-${selectForMessage}`}
            profileUserId={profile.id}
            profileUsername={profile.username}
            initialTab={initialTab}
            selectForMessage={selectForMessage}
        />
    );
};

export default ProfileConnectionsRoute;
