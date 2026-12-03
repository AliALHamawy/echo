"use client";

import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { backend, type BackendRecord } from "@/lib/backend";
import { createSupabaseBrowserClient } from "@/lib/supabase";
import { getErrorMessage } from "@/lib/posts";
import { toast } from "@/lib/toast";
import MessageHeader from "@/components/myComponents/MessageHeader";
import MessageList from "@/components/myComponents/MessageList";
import MessageInput from "@/components/myComponents/MessageInput";
import { ConversationSkeleton } from "@/components/ui/skeletons/ConversationSkeleton";
import { ChatConversation } from "@/types/chat";
import {
    blockUser,
    clearConversationForUser,
    fetchThreadMessages,
    fetchUserBlockStatuses,
    getInitials,
    getUserAvatarUrl,
    getDateGroupLabel,
    groupMessagesByDate,
    mapMessageRecord,
    markThreadAsRead,
    messageInvolvesThread,
    hideMessageForUser,
    removeMessageFromGroups,
    sendThreadMessage,
    unblockUser,
    unsendMessage,
    type MessageRecord,
    type UserBlockStatus,
} from "@/lib/messages";

const Page = () => {
    const searchParams = useSearchParams();
    const peerUserId = searchParams.get("userId");
    const [currentUserId, setCurrentUserId] = useState(() => backend.authStore.record?.id ?? "");
    const [otherUser, setOtherUser] = useState<BackendRecord | null>(null);
    const [messages, setMessages] = useState<ChatConversation["messages"]>([]);
    const [isSending, setIsSending] = useState(false);
    const [loading, setLoading] = useState(true);
    const [sendError, setSendError] = useState("");
    const [loadError, setLoadError] = useState("");
    const [blockStatus, setBlockStatus] = useState<UserBlockStatus>({
        blockedByCurrentUser: false,
        blockedCurrentUser: false,
    });
    const [isBlockActionPending, setIsBlockActionPending] = useState(false);
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const sendInFlightRef = useRef(false);

    const currentUser = backend.authStore.record;

    useEffect(() => {
        const syncAuth = () => {
            setCurrentUserId(backend.authStore.record?.id ?? "");
        };

        syncAuth();
        return backend.authStore.onChange(syncAuth);
    }, []);

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    };

    const loadConversation = useCallback(async () => {
        const authUserId = backend.authStore.record?.id;

        if (!authUserId) {
            setOtherUser(null);
            setMessages([]);
            setBlockStatus({ blockedByCurrentUser: false, blockedCurrentUser: false });
            setLoading(false);
            return;
        }

        setLoading(true);
        setSendError("");
        setLoadError("");
        setOtherUser(null);
        setMessages([]);
        setBlockStatus({ blockedByCurrentUser: false, blockedCurrentUser: false });

        try {
            let targetUser: BackendRecord | null = null;

            if (peerUserId) {
                targetUser = await backend.collection("users").getOne(peerUserId, { requestKey: null });
            } else {
                const users = await backend
                    .collection("users")
                    .getFullList({
                        filter: `id != "${authUserId}"`,
                        sort: "-updated",
                        requestKey: null,
                    });
                targetUser = users[0] ?? null;
            }

            setOtherUser(targetUser);

            if (!targetUser) {
                setMessages([]);
                setBlockStatus({ blockedByCurrentUser: false, blockedCurrentUser: false });
                return;
            }

            const [records, blockStatuses] = await Promise.all([
                fetchThreadMessages(authUserId, targetUser.id),
                fetchUserBlockStatuses(authUserId),
            ]);
            setMessages(groupMessagesByDate(records, authUserId));
            setBlockStatus(blockStatuses.get(targetUser.id) ?? {
                blockedByCurrentUser: false,
                blockedCurrentUser: false,
            });
            try {
                await markThreadAsRead(authUserId, targetUser.id);
            } catch (error) {
                console.error("Unable to mark messages as read:", error);
                toast.error("Unable to update message status", getErrorMessage(error, "Please try again."));
            }
        } catch (error) {
            console.error("Unable to load conversation:", error);
            setMessages([]);
            setOtherUser(null);
            setLoadError(getErrorMessage(error, "Unable to load this conversation."));
            toast.error("Unable to load conversation", getErrorMessage(error, "Please try again."));
        } finally {
            setLoading(false);
        }
    }, [peerUserId]);

    useEffect(() => {
        queueMicrotask(() => void loadConversation());
    }, [loadConversation, currentUserId]);

    useEffect(() => {
        if (!loading) {
            scrollToBottom();
        }
    }, [loading, messages]);

    useEffect(() => {
        const authUserId = backend.authStore.record?.id;
        const otherUserId = otherUser?.id;
        if (!authUserId || !otherUserId) return;

        const channel = createSupabaseBrowserClient()
            .channel(`chat:${otherUserId}`)
            .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages" }, (payload) => {
                const record = payload.new as MessageRecord;
                if (!messageInvolvesThread(record, authUserId, otherUserId)) return;
                setMessages((current) => {
                    const nextMessage = mapMessageRecord(record, authUserId);
                    if (current.some((group) => group.items.some((item) => item.id === nextMessage.id))) return current;
                    const date = getDateGroupLabel(record.created);
                    const groupIndex = current.findIndex((group) => group.date === date);
                    if (groupIndex === -1) return [...current, { date, items: [nextMessage] }];
                    return current.map((group, index) => (
                        index === groupIndex
                            ? { ...group, items: [...group.items, nextMessage] }
                            : group
                    ));
                });
                if (record.recipient === authUserId) {
                    void markThreadAsRead(authUserId, otherUserId).catch((error: unknown) => {
                        console.error("Unable to mark incoming message as read:", error);
                        toast.error("Unable to update message status", getErrorMessage(error, "Please try again."));
                    });
                }
            })
            .on("postgres_changes", { event: "UPDATE", schema: "public", table: "messages" }, (payload) => {
                const record = payload.new as MessageRecord;
                if (
                    !messageInvolvesThread(record, authUserId, otherUserId)
                    || record.sender !== authUserId
                ) return;

                setMessages((current) => current.map((group) => ({
                    ...group,
                    items: group.items.map((item) => (
                        item.id === record.id
                            ? { ...item, status: record.read ? "read" : "sent" }
                            : item
                    )),
                })));
            })
            .on("postgres_changes", { event: "DELETE", schema: "public", table: "messages" }, (payload) => {
                const record = payload.old as MessageRecord;
                if (!record.id) return;
                setMessages((current) => removeMessageFromGroups(current, record.id));
            })
            .on("postgres_changes", { event: "*", schema: "public", table: "user_blocks" }, () => {
                void fetchUserBlockStatuses(authUserId)
                    .then((statuses) => {
                        setBlockStatus(statuses.get(otherUserId) ?? {
                            blockedByCurrentUser: false,
                            blockedCurrentUser: false,
                        });
                    })
                    .catch((error: unknown) => {
                        console.error("Unable to refresh conversation block status:", error);
                        toast.error("Unable to refresh block status", getErrorMessage(error, "Please try again."));
                    });
            })
            .on("postgres_changes", {
                event: "*",
                schema: "public",
                table: "conversation_clears",
                filter: `user_id=eq.${authUserId}`,
            }, () => {
                void loadConversation();
            })
            .on("postgres_changes", {
                event: "INSERT",
                schema: "public",
                table: "message_hidden_for",
                filter: `user_id=eq.${authUserId}`,
            }, (payload) => {
                const hiddenMessage = payload.new as { message_id: string };
                setMessages((current) => removeMessageFromGroups(current, hiddenMessage.message_id));
            })
            .subscribe();

        return () => {
            void createSupabaseBrowserClient().removeChannel(channel);
        };
    }, [currentUserId, loadConversation, otherUser?.id]);

    const handleSendMessage = async (value: string) => {
        const authUserId = backend.authStore.record?.id;
        if (
            !authUserId
            || !otherUser
            || blockStatus.blockedByCurrentUser
            || blockStatus.blockedCurrentUser
            || !value.trim()
            || sendInFlightRef.current
        ) return;

        sendInFlightRef.current = true;
        setIsSending(true);
        setSendError("");

        try {
            const record = await sendThreadMessage(authUserId, otherUser.id, value);
            const newMessage = mapMessageRecord(record, authUserId);

            setMessages((previous) => {
                if (previous.some((group) => group.items.some((item) => item.id === newMessage.id))) {
                    return previous;
                }
                if (!previous.length) {
                    return [{ date: "Today", items: [newMessage] }];
                }

                const next = [...previous];
                const latestGroup = next[next.length - 1];
                if (latestGroup.date === "Today") {
                    latestGroup.items = [...latestGroup.items, newMessage];
                    return next;
                }

                return [...next, { date: "Today", items: [newMessage] }];
            });
        } catch (error) {
            console.error("Failed to send message", error);
            const message = getErrorMessage(error, "Message could not be sent. Try again.");
            setSendError(message);
            toast.error("Message not sent", message);
        } finally {
            sendInFlightRef.current = false;
            setIsSending(false);
        }
    };

    const handleToggleBlock = async () => {
        const authUserId = backend.authStore.record?.id;
        if (!authUserId || !otherUser || isBlockActionPending) return;

        setIsBlockActionPending(true);
        try {
            if (blockStatus.blockedByCurrentUser) {
                await unblockUser(authUserId, otherUser.id);
                setBlockStatus((current) => ({ ...current, blockedByCurrentUser: false }));
                toast.success("Account unblocked", `You can message ${otherUserName} again.`);
            } else {
                await blockUser(authUserId, otherUser.id);
                setBlockStatus((current) => ({ ...current, blockedByCurrentUser: true }));
                toast.success("Account blocked", `${otherUserName} can no longer message you.`);
            }
        } catch (error) {
            console.error("Unable to update block status:", error);
            toast.error(
                blockStatus.blockedByCurrentUser ? "Unable to unblock account" : "Unable to block account",
                getErrorMessage(error, "Please try again.")
            );
        } finally {
            setIsBlockActionPending(false);
        }
    };

    const handleClearConversation = async () => {
        const authUserId = backend.authStore.record?.id;
        if (!authUserId || !otherUser) {
            toast.error("Conversation not cleared", "You must be signed in to clear this conversation.");
            return false;
        }

        try {
            await clearConversationForUser(authUserId, otherUser.id);
            setMessages([]);
            toast.success("Conversation cleared", "Messages were removed from your inbox only.");
            return true;
        } catch (error) {
            console.error("Unable to clear conversation:", error);
            toast.error("Unable to clear conversation", getErrorMessage(error, "Please try again."));
            return false;
        }
    };

    const handleUnsendMessage = async (messageId: string) => {
        try {
            await unsendMessage(messageId);
            setMessages((current) => removeMessageFromGroups(current, messageId));
            toast.success("Message unsent");
        } catch (error) {
            console.error("Unable to unsend message:", error);
            toast.error("Unable to unsend message", getErrorMessage(error, "Please try again."));
        }
    };

    const handleDeleteMessageForMe = async (messageId: string) => {
        const authUserId = backend.authStore.record?.id;
        if (!authUserId) {
            toast.error("Message not deleted", "You must be signed in to delete this message.");
            return;
        }

        try {
            await hideMessageForUser(messageId, authUserId);
            setMessages((current) => removeMessageFromGroups(current, messageId));
            toast.success("Message deleted", "It is hidden from your conversation only.");
        } catch (error) {
            console.error("Unable to hide message:", error);
            toast.error("Unable to delete message", getErrorMessage(error, "Please try again."));
        }
    };

    const otherUserName = otherUser?.name || otherUser?.username || "Echo user";
    const otherUserUsername = otherUser?.username ? `@${otherUser.username}` : "";
    const otherUserAvatar = getUserAvatarUrl(otherUser);
    const otherUserInitials = getInitials(otherUserName);
    const currentUserAvatar = getUserAvatarUrl(currentUser);
    const currentUserInitials = getInitials(currentUser?.name || currentUser?.username || "Me");
    const hasMessages = messages.some((group) => group.items.length > 0);

    if (loading) {
        return <ConversationSkeleton />;
    }

    return (
        <div className="flex flex-col h-full w-full overflow-hidden justify-between relative">
            <div className="shrink-0">
                <MessageHeader
                    name={otherUserName}
                    username={otherUserUsername}
                    lastSeen={otherUser?.isOnline ? "Online now" : "Active recently"}
                    avtarImage={otherUserAvatar}
                    avatarFallback={otherUserInitials}
                    profileUserId={otherUser?.id}
                    blockedByCurrentUser={blockStatus.blockedByCurrentUser}
                    blockedCurrentUser={blockStatus.blockedCurrentUser}
                    blockActionPending={isBlockActionPending}
                    onToggleBlock={handleToggleBlock}
                    onClearConversation={handleClearConversation}
                />
            </div>

            <div className="flex-1 overflow-y-auto no-scrollbar min-h-0 w-full">
                {!otherUser ? (
                    <div className="p-6 text-sm text-muted-foreground">
                        {loadError || "No user found to message."}
                    </div>
                ) : (
                    <>
                        {!hasMessages && (
                            <div className="p-6 text-center text-sm text-muted-foreground">
                                No messages yet. Say hello to {otherUserName}.
                            </div>
                        )}
                        <MessageList
                            otherUserAvatar={otherUserAvatar}
                            otherUserInitials={otherUserInitials}
                            currentUserId={currentUserId || "user"}
                            currentUserAvatar={currentUserAvatar}
                            currentUserInitials={currentUserInitials}
                            messages={messages}
                            onUnsend={handleUnsendMessage}
                            onDeleteForMe={handleDeleteMessageForMe}
                        />
                        <div ref={messagesEndRef} />
                    </>
                )}
            </div>

            <div className="shrink-0">
                {sendError ? (
                    <p className="px-4 pb-1 text-xs text-destructive text-center">{sendError}</p>
                ) : null}
                <MessageInput
                    onSend={handleSendMessage}
                    disabled={
                        loading
                        || isSending
                        || !otherUser
                        || !currentUserId
                        || blockStatus.blockedByCurrentUser
                        || blockStatus.blockedCurrentUser
                    }
                    placeholder={
                        blockStatus.blockedByCurrentUser || blockStatus.blockedCurrentUser
                            ? "Messaging is unavailable"
                            : undefined
                    }
                />
            </div>
        </div>
    );
};

export default Page;
