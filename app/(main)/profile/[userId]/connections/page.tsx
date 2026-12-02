import ProfileConnections from "@/components/myComponents/ProfileConnections";

interface ProfileConnectionsRouteProps {
    params: Promise<{ userId: string }>;
    searchParams: Promise<{ tab?: string | string[] }>;
}

const ProfileConnectionsRoute = async ({
    params,
    searchParams,
}: ProfileConnectionsRouteProps) => {
    const [{ userId }, { tab }] = await Promise.all([params, searchParams]);
    const initialTab = tab === "following" ? "following" : "followers";

    return (
        <ProfileConnections
            key={initialTab}
            profileUserId={userId}
            initialTab={initialTab}
        />
    );
};

export default ProfileConnectionsRoute;
