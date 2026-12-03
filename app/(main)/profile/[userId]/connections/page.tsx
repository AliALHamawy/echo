import ProfileConnections from "@/components/myComponents/ProfileConnections";

interface ProfileConnectionsRouteProps {
    params: Promise<{ userId: string }>;
    searchParams: Promise<{ tab?: string | string[]; intent?: string | string[] }>;
}

const ProfileConnectionsRoute = async ({
    params,
    searchParams,
}: ProfileConnectionsRouteProps) => {
    const [{ userId }, { tab, intent }] = await Promise.all([params, searchParams]);
    const initialTab = tab === "following" ? "following" : "followers";
    const selectForMessage = intent === "message";

    return (
        <ProfileConnections
            key={`${initialTab}-${selectForMessage}`}
            profileUserId={userId}
            initialTab={initialTab}
            selectForMessage={selectForMessage}
        />
    );
};

export default ProfileConnectionsRoute;
