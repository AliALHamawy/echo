import type { BackendRecord } from "@/lib/backend";
import { backend } from "@/lib/backend";
import { createSupabaseBrowserClient } from "@/lib/supabase";
import type { Message, MessageStatus } from "@/types/chat";

export type MessageRecord = BackendRecord & {
    sender: string;
    recipient: string;
    text?: string;
    read?: boolean;
};

export type ConversationSummary = {
    peerId: string;
    lastMessage: MessageRecord;
    unreadCount: number;
};

export type UserBlockStatus = {
    blockedByCurrentUser: boolean;
    blockedCurrentUser: boolean;
};

function toMessageError(error: unknown, fallback: string): Error {
    if (error instanceof Error && error.message) return error;
    if (typeof error === "string" && error.trim()) return new Error(error);
    if (error && typeof error === "object" && "message" in error) {
        const message = (error as { message?: unknown }).message;
        if (typeof message === "string" && message.trim()) return new Error(message);
    }
    return new Error(fallback);
}

export function getInitials(value: string) {
    const parts = value.trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return "U";
    return parts
        .slice(0, 2)
        .map((part) => part[0])
        .join("")
        .toUpperCase();
}

export function getUserAvatarUrl(record: BackendRecord | null | undefined) {
    if (!record?.avatar || !record?.collectionId) return "";
    return backend.files.getURL(record, record.avatar);
}

export function formatConversationTime(dateString?: string) {
    if (!dateString) return "Now";

    const date = new Date(dateString);
    if (Number.isNaN(date.getTime())) return "Now";

    return new Intl.DateTimeFormat("en", {
        hour: "numeric",
        minute: "2-digit",
    }).format(date);
}

export function formatMessageTimestamp(dateString?: string) {
    if (!dateString) return "";

    const date = new Date(dateString);
    if (Number.isNaN(date.getTime())) return "";

    return date.toLocaleTimeString([], {
        hour: "numeric",
        minute: "2-digit",
    });
}

export function getDateGroupLabel(dateString: string) {
    const date = new Date(dateString);
    if (Number.isNaN(date.getTime())) return "Today";

    const today = new Date();
    const yesterday = new Date();
    yesterday.setDate(today.getDate() - 1);

    const isSameDay = (a: Date, b: Date) =>
        a.getFullYear() === b.getFullYear() &&
        a.getMonth() === b.getMonth() &&
        a.getDate() === b.getDate();

    if (isSameDay(date, today)) return "Today";
    if (isSameDay(date, yesterday)) return "Yesterday";

    return new Intl.DateTimeFormat("en", {
        month: "short",
        day: "numeric",
        year: date.getFullYear() !== today.getFullYear() ? "numeric" : undefined,
    }).format(date);
}

export function inboxFilter(currentUserId: string) {
    return `(sender = "${currentUserId}" || recipient = "${currentUserId}")`;
}

export function threadFilter(currentUserId: string, peerUserId: string) {
    return `((sender = "${currentUserId}" && recipient = "${peerUserId}") || (sender = "${peerUserId}" && recipient = "${currentUserId}"))`;
}

export function mapMessageRecord(record: MessageRecord, currentUserId: string): Message {
    const isMine = record.sender === currentUserId;
    let status: MessageStatus | undefined;

    if (isMine) {
        status = record.read ? "read" : "sent";
    }

    return {
        id: record.id,
        senderId: isMine ? "user" : "other",
        type: "text",
        text: record.text || "",
        timestamp: formatMessageTimestamp(record.created),
        status,
    };
}

export function groupMessagesByDate(records: MessageRecord[], currentUserId: string) {
    const groups: { date: string; items: Message[] }[] = [];
    const indexByDate = new Map<string, number>();
    const seenMessageIds = new Set<string>();

    for (const record of records) {
        if (seenMessageIds.has(record.id)) continue;
        seenMessageIds.add(record.id);

        const date = getDateGroupLabel(record.created);
        const message = mapMessageRecord(record, currentUserId);
        const existingIndex = indexByDate.get(date);

        if (existingIndex === undefined) {
            indexByDate.set(date, groups.length);
            groups.push({ date, items: [message] });
            continue;
        }

        groups[existingIndex].items.push(message);
    }

    return groups;
}

export function buildConversationSummaries(
    records: MessageRecord[],
    currentUserId: string
): Map<string, ConversationSummary> {
    const byPeer = new Map<string, { last: MessageRecord | null; unread: number }>();

    for (const record of records) {
        const peerId = record.sender === currentUserId ? record.recipient : record.sender;
        if (!peerId) continue;

        let entry = byPeer.get(peerId);
        if (!entry) {
            entry = { last: null, unread: 0 };
            byPeer.set(peerId, entry);
        }

        if (!entry.last || new Date(record.created) > new Date(entry.last.created)) {
            entry.last = record;
        }

        if (record.sender !== currentUserId && record.read !== true) {
            entry.unread += 1;
        }
    }

    const result = new Map<string, ConversationSummary>();

    for (const [peerId, { last, unread }] of byPeer) {
        if (last) {
            result.set(peerId, {
                peerId,
                lastMessage: last,
                unreadCount: unread,
            });
        }
    }

    return result;
}

export async function fetchInboxMessages(currentUserId: string) {
    const records = await backend.collection("messages").getFullList<MessageRecord>({
        filter: inboxFilter(currentUserId),
        sort: "-created",
        requestKey: null,
    });
    return filterVisibleMessages(records, currentUserId);
}

export async function fetchThreadMessages(currentUserId: string, peerUserId: string) {
    const records = await backend.collection("messages").getFullList<MessageRecord>({
        filter: threadFilter(currentUserId, peerUserId),
        sort: "created",
        requestKey: null,
    });
    return filterVisibleMessages(records, currentUserId);
}

async function filterVisibleMessages(records: MessageRecord[], currentUserId: string) {
    const client = createSupabaseBrowserClient();
    const [clearResult, hiddenResult] = await Promise.all([
        client
            .from("conversation_clears")
            .select("peer_id, cleared_at")
            .eq("user_id", currentUserId),
        client
            .from("message_hidden_for")
            .select("message_id")
            .eq("user_id", currentUserId),
    ]);

    if (clearResult.error) throw toMessageError(clearResult.error, "Unable to load cleared conversations.");
    if (hiddenResult.error) throw toMessageError(hiddenResult.error, "Unable to load hidden messages.");

    const clearedAtByPeer = new Map(
        (clearResult.data ?? []).map((clear) => [clear.peer_id, Date.parse(clear.cleared_at)])
    );
    const hiddenMessageIds = new Set((hiddenResult.data ?? []).map((hidden) => hidden.message_id));

    return records.filter((record) => {
        if (hiddenMessageIds.has(record.id)) return false;
        const peerId = record.sender === currentUserId ? record.recipient : record.sender;
        const clearedAt = clearedAtByPeer.get(peerId);
        return clearedAt === undefined || Date.parse(record.created) > clearedAt;
    });
}

export async function fetchUserBlockStatuses(currentUserId: string) {
    const { data, error } = await createSupabaseBrowserClient()
        .from("user_blocks")
        .select("blocker_id, blocked_id")
        .or(`blocker_id.eq.${currentUserId},blocked_id.eq.${currentUserId}`);

    if (error) throw toMessageError(error, "Unable to load block status.");

    const statuses = new Map<string, UserBlockStatus>();
    for (const block of data ?? []) {
        const peerId = block.blocker_id === currentUserId ? block.blocked_id : block.blocker_id;
        const status = statuses.get(peerId) ?? {
            blockedByCurrentUser: false,
            blockedCurrentUser: false,
        };
        if (block.blocker_id === currentUserId) {
            status.blockedByCurrentUser = true;
        } else {
            status.blockedCurrentUser = true;
        }
        statuses.set(peerId, status);
    }
    return statuses;
}

export async function blockUser(currentUserId: string, peerUserId: string) {
    const { error } = await createSupabaseBrowserClient()
        .from("user_blocks")
        .upsert(
            { blocker_id: currentUserId, blocked_id: peerUserId },
            { onConflict: "blocker_id,blocked_id", ignoreDuplicates: true }
        );
    if (error) throw toMessageError(error, "Unable to block this account.");
}

export async function unblockUser(currentUserId: string, peerUserId: string) {
    const { error } = await createSupabaseBrowserClient()
        .from("user_blocks")
        .delete()
        .eq("blocker_id", currentUserId)
        .eq("blocked_id", peerUserId);
    if (error) throw toMessageError(error, "Unable to unblock this account.");
}

export async function clearConversationForUser(currentUserId: string, peerUserId: string) {
    const { error } = await createSupabaseBrowserClient()
        .from("conversation_clears")
        .upsert(
            {
                user_id: currentUserId,
                peer_id: peerUserId,
                cleared_at: new Date().toISOString(),
            },
            { onConflict: "user_id,peer_id" }
        );
    if (error) throw toMessageError(error, "Unable to clear this conversation.");
}

export async function hideMessageForUser(messageId: string, currentUserId: string) {
    const { error } = await createSupabaseBrowserClient()
        .from("message_hidden_for")
        .insert({ message_id: messageId, user_id: currentUserId });
    if (error) throw toMessageError(error, "Unable to delete this message for you.");
}

export async function unsendMessage(messageId: string) {
    await backend.collection("messages").delete(messageId);
}

export function removeMessageFromGroups(
    groups: { date: string; items: Message[] }[],
    messageId: string
) {
    return groups
        .map((group) => ({
            ...group,
            items: group.items.filter((item) => item.id !== messageId),
        }))
        .filter((group) => group.items.length > 0);
}

export async function markThreadAsRead(currentUserId: string, peerUserId: string) {
    const records = await fetchThreadMessages(currentUserId, peerUserId);
    const unreadIncoming = records.filter(
        (record) => record.recipient === currentUserId && record.read !== true
    );

    await Promise.all(
        unreadIncoming.map((record) =>
            backend.collection("messages").update(record.id, { read: true }, { requestKey: null })
        )
    );
}

export async function sendThreadMessage(currentUserId: string, peerUserId: string, text: string) {
    return backend.collection("messages").create(
        {
            sender: currentUserId,
            recipient: peerUserId,
            text: text.trim(),
        },
        { requestKey: null }
    ) as Promise<MessageRecord>;
}

export function messageInvolvesUser(record: MessageRecord, userId: string) {
    return record.sender === userId || record.recipient === userId;
}

export function messageInvolvesThread(record: MessageRecord, currentUserId: string, peerUserId: string) {
    return (
        (record.sender === currentUserId && record.recipient === peerUserId) ||
        (record.sender === peerUserId && record.recipient === currentUserId)
    );
}
