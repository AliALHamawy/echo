"use client"

import { Card, CardContent } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Ellipsis, Flag, Pencil, Pin, Sparkles, Trash2 } from "lucide-react";
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuItem, DropdownMenuContent } from "@/components/ui/dropdown-menu";
import { getErrorMessage, type Post } from "@/lib/posts";
import { backend } from "@/lib/backend";
import { createSupabaseBrowserClient } from "@/lib/supabase";
import { useEffect, useRef, useState } from "react";
import PostActions from "./PostActions";
import PostComments from "./PostComments";
import Link from "next/link";
import { formatPostContent } from "@/lib/post-content";
import { Textarea } from "@/components/ui/textarea";
import { reportPost } from "@/lib/moderation";
import { setAuthorPreference } from "@/lib/preferences";
import { getProfileHref } from "@/lib/profile";
import { toast } from "@/lib/toast";
import UserNameWithBadge from "./UserNameWithBadge";

interface MyCardProps {
    post: Post;
    onPostChanged?: () => void;
    onPostDeleted?: () => void;
    alwaysShowComments?: boolean;
}

const MyCard = ({ post, onPostChanged, onPostDeleted, alwaysShowComments = false }: MyCardProps) => {
    const { userAvatar, name, userName, createdAt, postDescription, numberOfLikes, numberOfComments } = post;
    const [showComments, setShowComments] = useState(alwaysShowComments);
    const [commentCount, setCommentCount] = useState(numberOfComments);
    const [displayedContent, setDisplayedContent] = useState(postDescription);
    const [editOpen, setEditOpen] = useState(false);
    const [deleteOpen, setDeleteOpen] = useState(false);
    const [reportOpen, setReportOpen] = useState(false);
    const [reportReason, setReportReason] = useState("");
    const [editContent, setEditContent] = useState(postDescription);
    const [isSaving, setIsSaving] = useState(false);
    const [modalError, setModalError] = useState("");
    const commentsRef = useRef<HTMLDivElement>(null);
    const currentUser = backend.authStore.record;
    const isOwner = currentUser?.id === post.authorId;
    const canPinPost = isOwner && currentUser?.username?.toLowerCase() === "ali_alhamawy";
    const authorProfileHref = getProfileHref(userName);
    const authorIdentity = (
        <>
            <Avatar className='h-8 w-8 cursor-pointer transition-opacity hover:opacity-80'>
                {userAvatar ? <AvatarImage src={userAvatar} alt={`${name}'s avatar`} /> : null}
                <AvatarFallback>{name.slice(0, 2).toUpperCase()}</AvatarFallback>
            </Avatar>
            <div className="flex flex-col">
                <UserNameWithBadge
                    userId={post.authorId}
                    username={userName}
                    name={name}
                    className="text-sm text-foreground leading-tight hover:underline"
                />
                <span className='text-xs text-muted-foreground hover:underline'>{userName}</span>
            </div>
        </>
    );

    useEffect(() => {
        if (alwaysShowComments || !showComments) return;

        const handleOutsideClick = (event: MouseEvent) => {
            const target = event.target;
            if (!(target instanceof Node)) return;
            if (commentsRef.current?.contains(target)) return;
            if (target instanceof Element && target.closest('[aria-label="View comments"]')) return;
            setShowComments(false);
        };

        document.addEventListener("mousedown", handleOutsideClick);
        return () => document.removeEventListener("mousedown", handleOutsideClick);
    }, [alwaysShowComments, showComments]);

    useEffect(() => {
        let active = true;
        const client = createSupabaseBrowserClient();
        const refreshCommentCount = async () => {
            const { count, error } = await client
                .from("comments")
                .select("id", { count: "exact", head: true })
                .eq("post_id", post.id);

            if (error) {
                console.error("Unable to load post comment count:", error);
                return;
            }
            if (active) setCommentCount(count ?? 0);
        };
        const channel = client
            .channel(`post-comment-count:${post.id}`)
            .on("postgres_changes", {
                event: "*",
                schema: "public",
                table: "comments",
                filter: `post_id=eq.${post.id}`,
            }, () => {
                void refreshCommentCount();
            })
            .subscribe();

        void refreshCommentCount();

        return () => {
            active = false;
            void client.removeChannel(channel);
        };
    }, [post.id]);

    const openEditModal = () => {
        setEditContent(displayedContent);
        setModalError("");
        setEditOpen(true);
    };

    const handleEdit = async () => {
        const content = editContent.trim();
        if (!content || content === displayedContent || isSaving) return;

        setIsSaving(true);
        setModalError("");
        try {
            await backend.collection("posts").update(post.id, { content });
            setDisplayedContent(content);
            setEditOpen(false);
            onPostChanged?.();
        } catch (error) {
            setModalError(error instanceof Error ? error.message : "Unable to update this post.");
        } finally {
            setIsSaving(false);
        }
    };

    const handleDelete = async () => {
        if (isSaving) return;

        setIsSaving(true);
        setModalError("");
        try {
            await backend.collection("posts").delete(post.id);
            setDeleteOpen(false);
            onPostChanged?.();
            onPostDeleted?.();
        } catch (error) {
            setModalError(error instanceof Error ? error.message : "Unable to delete this post.");
        } finally {
            setIsSaving(false);
        }
    };

    const handlePreference = async (preferenceStatus: "interested" | "not_interested") => {
        const userId = backend.authStore.record?.id;
        if (!userId || isSaving) return;

        setIsSaving(true);
        setModalError("");
        try {
            await setAuthorPreference(userId, post.authorId, preferenceStatus);
        } catch (error) {
            setModalError(error instanceof Error ? error.message : "Unable to save your preference.");
        } finally {
            setIsSaving(false);
        }
    };

    const handleReport = async () => {
        const userId = backend.authStore.record?.id;
        const reason = reportReason.trim();
        if (!userId || !reason || isSaving) return;

        setIsSaving(true);
        setModalError("");
        try {
            await reportPost(userId, post.id, reason);
            setReportReason("");
            setReportOpen(false);
        } catch (error) {
            setModalError(error instanceof Error ? error.message : "Unable to submit this report.");
        } finally {
            setIsSaving(false);
        }
    };

    const handlePinToggle = async () => {
        const user = backend.authStore.record;
        if (
            !user
            || user.id !== post.authorId
            || user.username?.toLowerCase() !== "ali_alhamawy"
            || isSaving
        ) return;

        setIsSaving(true);
        try {
            const { error } = await createSupabaseBrowserClient().rpc("set_creator_pinned_post", {
                p_post_id: post.id,
                p_is_pinned: !post.isPinned,
            });
            if (error) throw error;

            onPostChanged?.();
            toast.success(
                post.isPinned ? "Post unpinned" : "Post pinned",
                post.isPinned ? "The post was removed from the top of your feeds." : "The post now appears first in your feeds."
            );
        } catch (error) {
            console.error("Unable to update pinned post:", error);
            toast.error("Unable to update pinned post", getErrorMessage(error, "Please try again."));
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <Card className="post-card rounded-none p-5 bg-transparent border border-border transition-[0.3s] hover:border-foreground/15 outline-none">
            <div className="flex justify-between items-center">
                <div className="flex justify-start items-center gap-3">
                    {authorProfileHref ? (
                        <Link
                            href={authorProfileHref}
                            aria-label={`View ${name}'s profile`}
                            className="flex items-center gap-3"
                        >
                            {authorIdentity}
                        </Link>
                    ) : (
                        <div className="flex items-center gap-3">{authorIdentity}</div>
                    )}
                    <span className='text-xs text-muted-foreground ml-2'>{createdAt}</span>
                </div>

                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <button className="outline-none hover:bg-muted/50 h-7 w-7 flex items-center justify-center group rounded-sm transition-colors">
                            <Ellipsis className="text-foreground/40 transition-[0.3s] group-hover:text-foreground" width={17} />
                        </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="rounded-none w-40">
                        {isOwner ? (
                            <>
                                <DropdownMenuItem onSelect={openEditModal} className="justify-between rounded-none">
                                    Edit
                                    <Pencil className="size-4" />
                                </DropdownMenuItem>
                                {canPinPost && (
                                    <DropdownMenuItem
                                        disabled={isSaving}
                                        onSelect={() => void handlePinToggle()}
                                        className="justify-between rounded-none"
                                    >
                                        {post.isPinned ? "Unpin post" : "Pin post"}
                                        <Pin className="size-4" />
                                    </DropdownMenuItem>
                                )}
                                <DropdownMenuItem onSelect={() => { setModalError(""); setDeleteOpen(true) }} variant="destructive" className="justify-between rounded-none">
                                    Delete
                                    <Trash2 className="size-4" />
                                </DropdownMenuItem>
                            </>
                        ) : (
                            <>
                                <DropdownMenuItem onSelect={() => void handlePreference("interested")} className="justify-between rounded-none">
                                    Interested
                                    <Sparkles className="size-4" />
                                </DropdownMenuItem>
                                <DropdownMenuItem onSelect={() => void handlePreference("not_interested")} className="justify-between rounded-none">
                                    Not interested
                                    <Sparkles className="size-4" />
                                </DropdownMenuItem>
                                <DropdownMenuItem onSelect={() => { setModalError(""); setReportOpen(true) }} variant="destructive" className="justify-between rounded-none">
                                    Report
                                    <Flag className="size-4" />
                                </DropdownMenuItem>
                            </>
                        )}
                    </DropdownMenuContent>
                </DropdownMenu>
            </div>

            {post.isPinned && (
                <div className="mb-1 flex items-center gap-1 text-xs text-neutral-400">
                    <Pin className="size-3" />
                    <span>Pinned</span>
                </div>
            )}

            <CardContent className="whitespace-pre-wrap px-0 py-3 text-sm text-foreground/90">
                {formatPostContent(displayedContent)}
            </CardContent>

            <PostActions postId={post.id} likes={numberOfLikes} comments={commentCount} likedByViewer={post.likedByViewer} commentsEnabled={post.commentsEnabled && !alwaysShowComments} onCommentsClick={() => setShowComments((visible) => !visible)} />
            {post.commentsEnabled && (alwaysShowComments || showComments) && <div ref={commentsRef}><PostComments postId={post.id} onCommentCountChange={setCommentCount} /></div>}

            {editOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" role="dialog" aria-modal="true" aria-labelledby={`edit-post-title-${post.id}`}>
                    <div className="w-full max-w-lg border border-border bg-background p-5 text-foreground shadow-2xl">
                        <h2 id={`edit-post-title-${post.id}`} className="text-base font-semibold">Edit post</h2>
                        <Textarea
                            value={editContent}
                            onChange={(event) => setEditContent(event.target.value)}
                            className="mt-4 min-h-32 resize-y rounded-none border border-border bg-background"
                            disabled={isSaving}
                            autoFocus
                        />
                        {modalError && <p className="mt-2 text-sm text-destructive">{modalError}</p>}
                        <div className="mt-4 flex justify-end gap-2">
                            <button type="button" onClick={() => setEditOpen(false)} disabled={isSaving} className="border border-border px-3 py-2 text-sm hover:bg-muted disabled:opacity-50">Cancel</button>
                            <button type="button" onClick={() => void handleEdit()} disabled={isSaving || !editContent.trim() || editContent.trim() === displayedContent} className="border border-border bg-foreground px-3 py-2 text-sm text-background hover:bg-foreground/90 disabled:opacity-50">{isSaving ? "Saving..." : "Save changes"}</button>
                        </div>
                    </div>
                </div>
            )}

            {deleteOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" role="dialog" aria-modal="true" aria-labelledby={`delete-post-title-${post.id}`}>
                    <div className="w-full max-w-md border border-border bg-background p-5 text-foreground shadow-2xl">
                        <h2 id={`delete-post-title-${post.id}`} className="text-base font-semibold">Delete post?</h2>
                        <p className="mt-2 text-sm text-muted-foreground">This action cannot be undone.</p>
                        {modalError && <p className="mt-2 text-sm text-destructive">{modalError}</p>}
                        <div className="mt-5 flex justify-end gap-2">
                            <button type="button" onClick={() => setDeleteOpen(false)} disabled={isSaving} className="border border-border px-3 py-2 text-sm hover:bg-muted disabled:opacity-50">Cancel</button>
                            <button type="button" onClick={() => void handleDelete()} disabled={isSaving} className="border border-destructive bg-destructive px-3 py-2 text-sm text-destructive-foreground hover:bg-destructive/90 disabled:opacity-50">{isSaving ? "Deleting..." : "Delete post"}</button>
                        </div>
                    </div>
                </div>
            )}

            {reportOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" role="dialog" aria-modal="true" aria-labelledby={`report-post-title-${post.id}`}>
                    <div className="w-full max-w-md border border-border bg-background p-5 text-foreground shadow-2xl">
                        <h2 id={`report-post-title-${post.id}`} className="text-base font-semibold">Report post</h2>
                        <p className="mt-2 text-sm text-muted-foreground">Tell us why this post should be reviewed.</p>
                        <Textarea
                            value={reportReason}
                            onChange={(event) => setReportReason(event.target.value)}
                            placeholder="Reason for reporting..."
                            className="mt-4 min-h-24 resize-y rounded-none border border-border bg-background"
                            disabled={isSaving}
                            autoFocus
                        />
                        {modalError && <p className="mt-2 text-sm text-destructive">{modalError}</p>}
                        <div className="mt-4 flex justify-end gap-2">
                            <button type="button" onClick={() => setReportOpen(false)} disabled={isSaving} className="rounded-none border border-border px-3 py-2 text-sm hover:bg-muted disabled:opacity-50">Cancel</button>
                            <button type="button" onClick={() => void handleReport()} disabled={isSaving || !reportReason.trim()} className="rounded-none border border-border bg-foreground px-3 py-2 text-sm text-background hover:bg-foreground/90 disabled:opacity-50">{isSaving ? "Submitting..." : "Submit report"}</button>
                        </div>
                    </div>
                </div>
            )}
        </Card>
    )
}

export default MyCard;