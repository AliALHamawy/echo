import { useEffect, useRef, useState } from "react";
import type { MouseEvent as ReactMouseEvent, TouchEvent as ReactTouchEvent } from "react";
import { Trash2 } from "lucide-react";
import type { ChatConversation } from "@/types/chat";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

interface MessageListProps {
    messages: ChatConversation["messages"];
    otherUserAvatar: string;
    otherUserInitials: string;
    currentUserId?: string;
    currentUserAvatar?: string;
    currentUserInitials?: string;
    onUnsend: (messageId: string) => Promise<void>;
    onDeleteForMe: (messageId: string) => Promise<void>;
}

type MessageMenuState = {
    messageId: string;
    isMine: boolean;
    left: number;
    top: number;
};

const MessageList = ({
    messages,
    otherUserAvatar,
    otherUserInitials,
    currentUserId = "user",
    currentUserAvatar,
    currentUserInitials = "ME",
    onUnsend,
    onDeleteForMe,
}: MessageListProps) => {
    const [contextMenu, setContextMenu] = useState<MessageMenuState | null>(null);
    const longPressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const touchOrigin = useRef<{ x: number; y: number } | null>(null);
    const seenMessageIds = new Set<string>();
    const uniqueGroups = messages
        .map((group) => ({
            ...group,
            items: group.items.filter((item) => {
                if (seenMessageIds.has(item.id)) return false;
                seenMessageIds.add(item.id);
                return true;
            }),
        }))
        .filter((group) => group.items.length > 0);

    const clearLongPress = () => {
        if (longPressTimer.current) {
            clearTimeout(longPressTimer.current);
            longPressTimer.current = null;
        }
    };

    const openContextMenu = (messageId: string, isMine: boolean, x: number, y: number) => {
        const menuWidth = 176;
        const menuHeight = 48;
        const left = Math.max(8, Math.min(x, window.innerWidth - menuWidth - 8));
        const top = y + menuHeight + 8 > window.innerHeight
            ? Math.max(8, y - menuHeight)
            : y;
        setContextMenu({ messageId, isMine, left, top });
    };

    const handleContextMenu = (
        event: ReactMouseEvent<HTMLParagraphElement>,
        messageId: string,
        isMine: boolean
    ) => {
        event.preventDefault();
        openContextMenu(messageId, isMine, event.clientX, event.clientY);
    };

    const handleTouchStart = (
        event: ReactTouchEvent<HTMLParagraphElement>,
        messageId: string,
        isMine: boolean
    ) => {
        clearLongPress();
        if (event.touches.length !== 1) return;

        const touch = event.touches[0];
        touchOrigin.current = { x: touch.clientX, y: touch.clientY };
        const x = touch.clientX;
        const y = touch.clientY;
        longPressTimer.current = setTimeout(() => {
            const selection = window.getSelection();
            if (!selection || selection.isCollapsed) {
                openContextMenu(messageId, isMine, x, y);
            }
            longPressTimer.current = null;
        }, 550);
    };

    const handleTouchMove = (event: ReactTouchEvent<HTMLParagraphElement>) => {
        const origin = touchOrigin.current;
        const touch = event.touches[0];
        if (!origin || !touch) return;
        if (Math.hypot(touch.clientX - origin.x, touch.clientY - origin.y) > 10) {
            clearLongPress();
            touchOrigin.current = null;
        }
    };

    const handleTouchEnd = () => {
        clearLongPress();
        touchOrigin.current = null;
    };

    useEffect(() => {
        if (!contextMenu) return;
        const closeOnEscape = (event: KeyboardEvent) => {
            if (event.key === "Escape") setContextMenu(null);
        };
        window.addEventListener("keydown", closeOnEscape);
        return () => window.removeEventListener("keydown", closeOnEscape);
    }, [contextMenu]);

    useEffect(() => () => {
        if (longPressTimer.current) clearTimeout(longPressTimer.current);
    }, []);

    const runMessageAction = async () => {
        if (!contextMenu) return;
        const { messageId, isMine } = contextMenu;
        setContextMenu(null);
        if (isMine) {
            await onUnsend(messageId);
        } else {
            await onDeleteForMe(messageId);
        }
    };

    return (
        <>
            <div className="flex flex-col space-y-6 px-2 py-6 w-full relative overflow-y-auto no-scrollbar">
                {uniqueGroups.map((group) => (
                    <div key={group.date} className="flex flex-col space-y-4">
                        <div className="flex justify-center my-2">
                            <span className="border border-neutral-800 bg-neutral-950 px-3 py-1 text-xs text-neutral-400">
                                {group.date}
                            </span>
                        </div>

                        {group.items.map((item, index) => {
                            const isMe = item.senderId === "user" || item.senderId === currentUserId;
                            const nextItem = group.items[index + 1];
                            const isLastFromSender = !nextItem || nextItem.senderId !== item.senderId;
                            const messageActions = {
                                onContextMenu: (event: ReactMouseEvent<HTMLParagraphElement>) =>
                                    handleContextMenu(event, item.id, isMe),
                                onTouchStart: (event: ReactTouchEvent<HTMLParagraphElement>) =>
                                    handleTouchStart(event, item.id, isMe),
                                onTouchEnd: handleTouchEnd,
                                onTouchCancel: handleTouchEnd,
                                onTouchMove: handleTouchMove,
                            };

                            return isMe ? (
                                <div key={item.id} className="flex flex-col gap-1 text-end self-end">
                                    <div className="flex gap-2 items-end self-end">
                                        <p
                                            {...messageActions}
                                            className="text-md font-normal text-background bg-foreground px-4 py-2 w-fit max-w-xs md:max-w-md text-start"
                                        >
                                            {item.text}
                                        </p>
                                        {isLastFromSender ? (
                                            <Avatar className="h-8 w-8 shrink-0">
                                                <AvatarImage src={currentUserAvatar} />
                                                <AvatarFallback>{currentUserInitials}</AvatarFallback>
                                            </Avatar>
                                        ) : (
                                            <div className="w-8 shrink-0" />
                                        )}
                                    </div>
                                    {isLastFromSender && (
                                        <span className="text-muted-foreground/50 text-[13px] pr-10 capitalize">
                                            {item.status === "read" ? "Read" : item.status === "sent" ? "Sent" : item.timestamp}
                                        </span>
                                    )}
                                </div>
                            ) : (
                                <div key={item.id} className="flex flex-col gap-1 text-start self-start">
                                    <div className="flex gap-2 items-end">
                                        {isLastFromSender ? (
                                            <Avatar className="h-8 w-8 shrink-0">
                                                <AvatarImage src={otherUserAvatar} />
                                                <AvatarFallback>{otherUserInitials}</AvatarFallback>
                                            </Avatar>
                                        ) : (
                                            <div className="w-8 shrink-0" />
                                        )}
                                        <p
                                            {...messageActions}
                                            className="text-md font-normal text-muted-foreground bg-muted/60 px-4 py-2 w-fit max-w-xs md:max-w-md"
                                        >
                                            {item.text}
                                        </p>
                                    </div>
                                    {isLastFromSender && (
                                        <span className="text-muted-foreground/50 text-[13px] pl-10">
                                            {item.timestamp}
                                        </span>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                ))}
            </div>

            {contextMenu ? (
                <>
                    <button
                        type="button"
                        aria-label="Close message actions"
                        className="fixed inset-0 z-40 cursor-default"
                        onClick={() => setContextMenu(null)}
                    />
                    <div
                        role="menu"
                        aria-label="Message actions"
                        className="fixed z-50 min-w-44 rounded-none border border-neutral-800 bg-neutral-950 p-1 text-neutral-100 shadow-xl"
                        style={{ left: contextMenu.left, top: contextMenu.top }}
                    >
                        <button
                            type="button"
                            role="menuitem"
                            onClick={() => void runMessageAction()}
                            className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-neutral-900 focus-visible:bg-neutral-900 focus-visible:outline-none"
                        >
                            <Trash2 className="size-4" />
                            {contextMenu.isMine ? "Unsend" : "Delete message"}
                        </button>
                    </div>
                </>
            ) : null}
        </>
    );
};

export default MessageList;