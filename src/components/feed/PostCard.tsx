/* eslint-disable @next/next/no-img-element */
"use client";

import { Heart, MessageCircle, Share2, MoreHorizontal, Bookmark, Send, Reply, Edit2, Trash2, Flag, X, Loader2, FileText, Check, Eye, EyeOff, BarChart2, CheckCircle2, AtSign, ChevronDown, ChevronUp, CornerDownRight } from "lucide-react";
import { useState, useRef, useEffect } from "react";
import { createPortal } from "react-dom";
import { toggleLike, toggleSavePost, addComment, deleteComment, deletePost, updatePost, updateComment, toggleCommentVisibility, votePoll, Post } from "@/lib/services/posts";
import { getUserById, getAllUsers, type UserBasic } from "@/lib/services/users";
import { useAuthStore } from "@/store/useAuthStore";
import { formatDistanceToNow } from "date-fns";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useLightboxStore } from "@/store/useLightboxStore";
import toast from "react-hot-toast";

import AuthRequiredModal from "@/components/auth/AuthRequiredModal";
import VerifiedBadge from "@/components/ui/VerifiedBadge";
import UserAvatar from "@/components/ui/UserAvatar";

interface PostCardProps {
  post: Post;
}

export default function PostCard({ post }: PostCardProps) {
  const { profile, setProfile } = useAuthStore();
  const [isLiking, setIsLiking] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [showComments, setShowComments] = useState(false);
  const [commentText, setCommentText] = useState("");
  const [mentionUsers, setMentionUsers] = useState<UserBasic[]>([]);
  const [mentionQuery, setMentionQuery] = useState<string | null>(null);
  const [mentionStart, setMentionStart] = useState<number | null>(null);
  const [mentionEnd, setMentionEnd] = useState<number | null>(null);
  const [isLoadingMentionUsers, setIsLoadingMentionUsers] = useState(false);
  const mentionUsersRequestedRef = useRef(false);
  const [isCommenting, setIsCommenting] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authActionName, setAuthActionName] = useState("interact");
  const [showMenu, setShowMenu] = useState(false);

  const handleReportPost = async () => {
    setShowMenu(false);
    toast.success("Post reported to admins.");
    if (profile) {
      const { doc, setDoc, serverTimestamp } = await import('firebase/firestore');
      const { db } = await import('@/lib/firebase');
      const reportRef = doc(db, 'reports', `post_${post.id}_${profile.uid}`);
      await setDoc(reportRef, {
        targetId: post.id,
        targetType: 'post',
        reporterId: profile.uid,
        reason: 'user_flagged',
        createdAt: serverTimestamp()
      }, { merge: true });
    }
  };

  const handleBlockUser = async () => {
    setShowMenu(false);
    toast.success("User blocked. You will no longer see their posts.");
    if (profile) {
      const { updateUserProfile } = await import('@/lib/services/users');
      const blocked = (profile as any).blockedUsers || [];
      if (!blocked.includes(post.userId)) {
        await updateUserProfile(profile.uid, {
          blockedUsers: [...blocked, post.userId]
        } as any);
      }
    }
  };

  const [isDeleting, setIsDeleting] = useState(false);
  const [isLikesModalOpen, setIsLikesModalOpen] = useState(false);
  const [likesUsers, setLikesUsers] = useState<any[]>([]);
  const [isLoadingLikes, setIsLoadingLikes] = useState(false);
  
  const { openLightbox } = useLightboxStore();
  const [replyingTo, setReplyingTo] = useState<{ id: string; name: string; handle?: string } | null>(null);
  const [collapsedThreads, setCollapsedThreads] = useState<Set<string>>(new Set());
  
  const [isEditingPost, setIsEditingPost] = useState(false);
  const [editPostText, setEditPostText] = useState(post.content);
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  const [editingCommentId, setEditingCommentId] = useState<string | null>(null);
  const [editCommentText, setEditCommentText] = useState("");
  const [isExpanded, setIsExpanded] = useState(false);

  const commentInputRef = useRef<HTMLInputElement>(null);
  
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);

  const handleOpenLikesModal = async () => {
    setIsLikesModalOpen(true);
    if (!post.likes || post.likes.length === 0) return;
    
    setIsLoadingLikes(true);
    try {
      const usersData = await Promise.all(
        post.likes.map(id => getUserById(id))
      );
      setLikesUsers(usersData.filter(res => res.success && res.user).map(res => res.user));
    } catch (e) {
      console.error(e);
    } finally {
      setIsLoadingLikes(false);
    }
  };

  const promptGuestAuth = (action: string) => {
    setAuthActionName(action);
    setAuthModalOpen(true);
  };

  const toggleThreadCollapse = (commentId: string) => {
    setCollapsedThreads((prev) => {
      const next = new Set(prev);
      if (next.has(commentId)) {
        next.delete(commentId);
      } else {
        next.add(commentId);
      }
      return next;
    });
  };

  const handleReplyComment = (commentId: string, displayName: string, handle?: string) => {
    if (!profile) {
      promptGuestAuth("reply to comments");
      return;
    }
    const cleanHandle = (handle || "").trim();
    setReplyingTo({ id: commentId, name: displayName, handle: cleanHandle || undefined });
    setMentionQuery(null);
    setMentionStart(null);
    setMentionEnd(null);
    if (cleanHandle && !cleanHandle.includes(" ")) {
      setCommentText((prev) => {
        const prefix = `@${cleanHandle} `;
        return prev.startsWith(prefix) ? prev : prefix;
      });
    }
    // Expand parent thread if it was collapsed
    setCollapsedThreads((prev) => {
      if (!prev.has(commentId)) return prev;
      const next = new Set(prev);
      next.delete(commentId);
      return next;
    });
    if (!showComments) setShowComments(true);
    setTimeout(() => {
      commentInputRef.current?.focus();
    }, 100);
  };

  const handleCommentInputChange = (value: string) => {
    setCommentText(value);

    const cursor = commentInputRef.current?.selectionStart ?? value.length;
    const textBeforeCursor = value.slice(0, cursor);
    const match = textBeforeCursor.match(/(^|[\s(])@([a-zA-Z0-9_]*)$/);

    if (!match) {
      setMentionQuery(null);
      setMentionStart(null);
      setMentionEnd(null);
      return;
    }

    const start = cursor - match[2].length - 1;

    setMentionQuery(match[2]);
    setMentionStart(start);
    setMentionEnd(cursor);

    if (!mentionUsersRequestedRef.current) {
      mentionUsersRequestedRef.current = true;
      setIsLoadingMentionUsers(true);

      getAllUsers()
        .then((result) => {
          if (result.success && result.users) {
            setMentionUsers(result.users);
          }
        })
        .catch((error) => {
          console.error("Failed to load mention suggestions:", error);
        })
        .finally(() => {
          setIsLoadingMentionUsers(false);
        });
    }
  };

  const handleSelectMention = (selectedUser: UserBasic) => {
    if (mentionStart === null || mentionEnd === null) return;

    const cleanUsername = (selectedUser.username || "").trim();
    const mention = `@${cleanUsername}`;
    const updatedText =
      commentText.slice(0, mentionStart) +
      mention +
      " " +
      commentText.slice(mentionEnd);

    const cursorPosition = mentionStart + mention.length + 1;

    setCommentText(updatedText);
    setMentionQuery(null);
    setMentionStart(null);
    setMentionEnd(null);

    requestAnimationFrame(() => {
      commentInputRef.current?.focus();
      commentInputRef.current?.setSelectionRange(cursorPosition, cursorPosition);
    });
  };

  const filteredMentionUsers = mentionQuery === null
    ? []
    : mentionUsers
        .filter((mentionUser) =>
          mentionUser.uid !== profile?.uid &&
          mentionUser.username &&
          (mentionUser.username.toLowerCase().includes(mentionQuery.toLowerCase()) ||
           mentionUser.fullName?.toLowerCase().includes(mentionQuery.toLowerCase()))
        )
        .slice(0, 6);

  // Check if current user liked it
  const isLiked = profile ? post.likes?.includes(profile.uid) : false;
  const likeCount = post.likes?.length || 0;

  const handleLike = async () => {
    if (!profile) {
      promptGuestAuth("like posts");
      return;
    }
    if (isLiking) return;
    setIsLiking(true);
    const { triggerHaptic } = await import('@/lib/mobile/capacitorBridge');
    void triggerHaptic('light');
    await toggleLike(post.id, profile.uid);
    setIsLiking(false);
  };

  const isSaved = profile?.savedPosts?.includes(post.id) || false;

  const handleSave = async () => {
    if (!profile) {
      promptGuestAuth("save posts");
      return;
    }
    if (isSaving) return;
    setIsSaving(true);
    const res = await toggleSavePost(post.id, profile.uid);
    if (res.success && res.isSaved !== undefined) {
      // Update local profile state
      const newSavedPosts = res.isSaved 
        ? [...(profile.savedPosts || []), post.id]
        : (profile.savedPosts || []).filter(id => id !== post.id);
      
      setProfile({ ...profile, savedPosts: newSavedPosts });
    }
    setIsSaving(false);
  };

  const handleShare = async () => {
    const { nativeShare } = await import('@/lib/mobile/capacitorBridge');
    const shareUrl = `${window.location.origin}/feed?postId=${post.id}#post-${post.id}`;
    const shared = await nativeShare({
      title: `Post by ${post.user.name}`,
      text: post.content,
      url: shareUrl,
    });
    if (!shared) {
      navigator.clipboard.writeText(shareUrl);
      toast.success("Link copied to clipboard!");
    }
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) {
      promptGuestAuth("comment on posts");
      return;
    }
    if (!commentText.trim() || isCommenting) return;
    
    setIsCommenting(true);
    await addComment(post.id, profile, commentText.trim(), replyingTo?.id);
    setCommentText("");
    setReplyingTo(null);
    setIsCommenting(false);
  };

  const handleDeletePost = async () => {
    if (confirm("Are you sure you want to delete this post?")) {
      setIsDeleting(true);
      await deletePost(post.id);
      setIsDeleting(false);
      setShowMenu(false);
    }
  };

  const handleToggleCommentVisibility = async (commentId: string, currentIsHidden: boolean) => {
    if (!profile) return;
    const res = await toggleCommentVisibility(post.id, commentId, !currentIsHidden);
    if (res.success) {
      toast.success(currentIsHidden ? "Comment unhidden" : "Comment hidden");
    } else {
      toast.error(res.error || "Failed to update comment");
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    if (confirm("Delete this comment?")) {
      await deleteComment(post.id, commentId);
    }
  };

  const handleSavePostEdit = async () => {
    if (!editPostText.trim() || editPostText === post.content) {
      setIsEditingPost(false);
      return;
    }
    setIsSavingEdit(true);
    await updatePost(post.id, editPostText.trim());
    setIsSavingEdit(false);
    setIsEditingPost(false);
  };

  const handleSaveCommentEdit = async (commentId: string, currentContent: string) => {
    if (!editCommentText.trim() || editCommentText === currentContent) {
      setEditingCommentId(null);
      return;
    }
    await updateComment(post.id, commentId, editCommentText.trim());
    setEditingCommentId(null);
  };

  // Format timestamp safely
  let timeAgo = "Just now";
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const createdAt = post.createdAt as any;
  if (createdAt?.toDate && typeof createdAt.toDate === 'function') {
    timeAgo = formatDistanceToNow(createdAt.toDate(), { addSuffix: true });
  }

  const searchParams = useSearchParams();
  
  useEffect(() => {
    if (typeof window !== "undefined") {
      const hash = window.location.hash;
      const targetPostId = searchParams?.get("postId") || (hash.startsWith("#post-") ? hash.replace("#post-", "").split("-")[0] : null);
      const targetCommentId = searchParams?.get("commentId") || (hash.startsWith("#comment-") ? hash.replace("#comment-", "") : null);

      if (targetPostId === post.id) {
        if (targetCommentId || searchParams?.get("openComments") === "true") {
          setShowComments(true);
        }

        let attempts = 0;
        let timer: ReturnType<typeof setTimeout> | null = null;

        const tryScrollToTarget = () => {
          attempts += 1;

          if (targetCommentId) {
            const commentEl = document.getElementById(`comment-${targetCommentId}`);
            if (commentEl) {
              commentEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
              commentEl.classList.add('ring-2', 'ring-brand', 'shadow-[0_0_25px_rgba(56,189,248,0.6)]', 'rounded-2xl');
              setTimeout(() => {
                commentEl.classList.remove('ring-2', 'ring-brand', 'shadow-[0_0_25px_rgba(56,189,248,0.6)]', 'rounded-2xl');
              }, 4000);
              return;
            }
          } else {
            const el = document.getElementById(`post-${post.id}`);
            if (el) {
              el.scrollIntoView({ behavior: 'smooth', block: 'center' });
              el.classList.add('ring-2', 'ring-brand', 'shadow-[0_0_35px_rgba(56,189,248,0.6)]', 'scale-[1.01]');
              setTimeout(() => {
                el.classList.remove('ring-2', 'ring-brand', 'shadow-[0_0_35px_rgba(56,189,248,0.6)]', 'scale-[1.01]');
              }, 4000);
              return;
            }
          }

          if (attempts < 12) {
            timer = setTimeout(tryScrollToTarget, 150);
          } else if (targetCommentId) {
            const el = document.getElementById(`post-${post.id}`);
            if (el) {
              el.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
          }
        };

        timer = setTimeout(tryScrollToTarget, 200);
        return () => {
          if (timer) clearTimeout(timer);
        };
      }
    }
  }, [post.id, searchParams]);


  // Render comments recursively so replies can have unlimited nested replies without mobile overflow.
  const comments = post.comments ?? [];
  const commentById = new Map(comments.map((c) => [c.id, c]));

  const countDescendants = (parentId: string): number => {
    const direct = comments.filter((c) => c.replyToId === parentId);
    return direct.reduce((sum, child) => sum + 1 + countDescendants(child.id), 0);
  };

  const renderComment = (comment: (typeof comments)[number], depth = 0): React.ReactNode => {
    const replies = comments.filter(item => item.replyToId === comment.id);
    const parentComment = comment.replyToId ? commentById.get(comment.replyToId) : undefined;
    const isThreadCollapsed = collapsedThreads.has(comment.id);
    const totalRepliesCount = replies.length > 0 ? countDescendants(comment.id) : 0;

    const created = new Date(comment.createdAt);
    const commentTime = !isNaN(created.getTime())
      ? formatDistanceToNow(created, { addSuffix: true })
      : "Just now";
    const isOwnComment = profile?.uid === comment.userId;
    const canModerate = post.userId === profile?.uid || profile?.role === "admin";
    const canManage = isOwnComment || profile?.role === "admin";
    const displayName = comment.userId === profile?.uid
      ? profile?.fullName
      : comment.user.name;
    const cleanCommentHandle = (comment.userId === profile?.uid ? profile?.username : comment.user.handle)?.trim();
    const isActiveReplyTarget = replyingTo?.id === comment.id;

    return (
      <div
        key={comment.id}
        id={`comment-${comment.id}`}
        className="flex flex-col gap-2 transition-all duration-300"
      >
        <div className="flex gap-2.5 sm:gap-3">
          <Link href={`/profile?uid=${comment.userId}`} className="shrink-0">
            <UserAvatar
              src={comment.userId === profile?.uid ? profile?.avatar : comment.user.avatar}
              name={displayName}
              className={`${depth > 0 ? "w-7 h-7 sm:w-8 sm:h-8" : "w-8 h-8 sm:w-9 sm:h-9"} shadow-inner`}
              textClassName="text-xs font-bold"
            />
          </Link>

          <div className={`flex-1 min-w-0 rounded-2xl rounded-tl-sm p-2.5 sm:p-3 border transition-colors ${
            isActiveReplyTarget
              ? "bg-purple-950/35 border-brand/50"
              : "bg-slate-800/50 border-white/5"
          }`}>
            <div className="flex items-center justify-between gap-2 mb-1">
              <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                <Link
                  href={`/profile?uid=${comment.userId}`}
                  className="font-bold text-white text-xs sm:text-sm hover:text-brand transition-colors flex items-center gap-1 min-w-0"
                >
                  <span className="truncate">{displayName}</span>
                  <VerifiedBadge
                    tier={comment.userId === profile?.uid
                      ? (profile as any)?.subscriptionTier
                      : ((comment.user as any)?.subscriptionTier ||
                        (comment.user?.name?.includes("Elijah") ? "elite" : undefined))}
                  />
                </Link>
                {cleanCommentHandle && (
                  <span className="text-[11px] text-slate-400 truncate hidden sm:inline">
                    @{cleanCommentHandle}
                  </span>
                )}
                {parentComment && depth >= 3 && (
                  <button
                    type="button"
                    onClick={() => {
                      const el = document.getElementById(`comment-${parentComment.id}`);
                      el?.scrollIntoView({ behavior: "smooth", block: "center" });
                    }}
                    className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-purple-300 bg-purple-500/15 px-1.5 py-0.5 rounded-md hover:bg-purple-500/25 transition-colors"
                    title={`Replying to ${parentComment.user.name}`}
                  >
                    <CornerDownRight className="w-2.5 h-2.5" />
                    <span>@{parentComment.user.handle?.trim() || parentComment.user.name}</span>
                  </button>
                )}
              </div>
              <span className="text-[10px] text-slate-500 shrink-0">{commentTime}</span>
            </div>

            {editingCommentId === comment.id ? (
              <div className="mt-1 mb-2">
                <textarea
                  value={editCommentText}
                  onChange={(e) => setEditCommentText(e.target.value)}
                  rows={2}
                  className="w-full bg-slate-900 text-sm text-white p-2.5 rounded-xl border border-brand/50 focus:outline-none resize-none"
                />
                <div className="flex justify-end gap-2 mt-2">
                  <button
                    type="button"
                    onClick={() => setEditingCommentId(null)}
                    className="text-xs text-slate-400 hover:text-white px-2 py-1"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSaveCommentEdit(comment.id, comment.content)}
                    className="text-xs bg-brand text-slate-950 font-bold px-3 py-1 rounded-lg hover:opacity-90"
                  >
                    Save
                  </button>
                </div>
              </div>
            ) : (
              <p className={`text-sm whitespace-pre-wrap break-words leading-relaxed ${
                comment.isHidden ? "text-slate-500 italic" : "text-slate-200"
              }`}>
                {comment.isHidden && !canModerate
                  ? "This comment has been hidden."
                  : comment.content.split(/(@[a-zA-Z0-9_]+)/g).map((part, index) =>
                      part.startsWith("@") ? (
                        <Link
                          key={`${comment.id}-mention-${index}`}
                          href={`/profile?username=${encodeURIComponent(part.slice(1).trim())}`}
                          className="text-brand font-semibold hover:underline"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {part}
                        </Link>
                      ) : (
                        <span key={`${comment.id}-text-${index}`}>{part}</span>
                      )
                    )}
              </p>
            )}

            <div className="mt-2 pt-2 border-t border-white/5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => handleReplyComment(comment.id, displayName || "Member", cleanCommentHandle)}
                  className={`text-xs font-semibold flex items-center gap-1 transition-colors ${
                    isActiveReplyTarget ? "text-brand" : "text-slate-400 hover:text-brand"
                  }`}
                >
                  <Reply className="w-3.5 h-3.5" />
                  <span>Reply</span>
                </button>

                {replies.length > 0 && (
                  <button
                    type="button"
                    onClick={() => toggleThreadCollapse(comment.id)}
                    className="text-xs font-medium text-purple-300/90 hover:text-purple-200 flex items-center gap-1 transition-colors"
                  >
                    {isThreadCollapsed ? (
                      <>
                        <ChevronDown className="w-3.5 h-3.5" />
                        <span>
                          View {totalRepliesCount} {totalRepliesCount === 1 ? "reply" : "replies"}
                        </span>
                      </>
                    ) : (
                      <>
                        <ChevronUp className="w-3.5 h-3.5" />
                        <span>Hide {replies.length === 1 ? "reply" : "replies"}</span>
                      </>
                    )}
                  </button>
                )}
              </div>

              <div className="flex items-center gap-3">
                {canManage && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingCommentId(comment.id);
                        setEditCommentText(comment.content);
                      }}
                      className="text-xs text-slate-500 hover:text-white transition-colors"
                      aria-label="Edit comment"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteComment(comment.id)}
                      className="text-xs text-slate-500 hover:text-red-400 transition-colors"
                      aria-label="Delete comment"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </>
                )}

                {canModerate && (
                  <button
                    type="button"
                    onClick={() => handleToggleCommentVisibility(comment.id, !!comment.isHidden)}
                    className={`text-xs transition-colors ${
                      comment.isHidden
                        ? "text-amber-500 hover:text-amber-400"
                        : "text-slate-500 hover:text-white"
                    }`}
                    title={comment.isHidden ? "Unhide comment" : "Hide comment"}
                    aria-label={comment.isHidden ? "Unhide comment" : "Hide comment"}
                  >
                    {comment.isHidden
                      ? <Eye className="w-3.5 h-3.5" />
                      : <EyeOff className="w-3.5 h-3.5" />}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        {replies.length > 0 && !isThreadCollapsed && (
          <div
            className={
              depth < 3
                ? "ml-3 sm:ml-5 pl-2.5 sm:pl-3.5 border-l-2 border-purple-500/25 space-y-2.5 mt-1"
                : "space-y-2.5 mt-1"
            }
          >
            {replies.map(reply => renderComment(reply, depth + 1))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div id={`post-${post.id}`} className="neo-card p-4 sm:p-4 mb-2 sm:mb-3.5 border-y sm:border border-white/5 bg-slate-900/60 rounded-none sm:rounded-2xl hover:border-white/10 transition-colors duration-150">
      {/* Header */}
      <div className="flex items-center justify-between mb-3">
        <Link href={`/profile?uid=${post.userId}`} className="flex items-center gap-3 group min-w-0">
          <UserAvatar src={post.userId === profile?.uid ? profile?.avatar : post.user.avatar} name={post.userId === profile?.uid ? profile?.fullName : post.user.name} className="w-9 h-9 shrink-0 shadow-inner group-hover:scale-105 transition-transform" textClassName="text-xs font-bold" />
          <div className="min-w-0">
            <h4 className="font-bold text-sm text-white group-hover:text-purple-300 transition-colors flex items-center gap-1.5 truncate">
              <span className="truncate">{post.userId === profile?.uid ? profile?.fullName : post.user.name}</span>
              <VerifiedBadge tier={post.userId === profile?.uid ? (profile as any)?.subscriptionTier : ((post.user as any)?.subscriptionTier || (post.user?.handle === 'Rhockstar' || (post.user as any)?.role === 'admin' ? 'elite' : undefined))} />
            </h4>
            <div className="flex items-center gap-1.5 text-[11px] text-slate-400 truncate">
              <span className="truncate">@{post.user.handle}</span>
              <span>•</span>
              <span>{timeAgo}</span>
            </div>
          </div>
        </Link>
        <div className="relative z-20">
          <button 
            type="button"
            onClick={(e) => { e.preventDefault(); setShowMenu(!showMenu); }} 
            className="text-slate-400 hover:text-white transition-colors p-3 -m-1 rounded-full hover:bg-slate-800/50 flex items-center justify-center cursor-pointer"
            aria-label="Post Options"
          >
            <MoreHorizontal className="w-5 h-5" />
          </button>
          
          {showMenu && (
            <div className="absolute right-0 mt-2 w-48 rounded-xl bg-slate-900 border border-white/10 shadow-2xl overflow-hidden z-20 animate-in fade-in zoom-in-95 duration-200">
              {profile?.uid === post.userId ? (
                <>
                  <button onClick={() => { setIsEditingPost(true); setEditPostText(post.content); setShowMenu(false); }} className="w-full px-4 py-3 text-left text-sm text-slate-300 hover:bg-slate-800 hover:text-white transition-colors flex items-center gap-2">
                    <Edit2 className="w-4 h-4" /> Edit Post
                  </button>
                  <button onClick={handleDeletePost} disabled={isDeleting} className="w-full px-4 py-3 text-left text-sm text-red-400 hover:bg-slate-800 hover:text-red-300 transition-colors flex items-center gap-2 disabled:opacity-50">
                    <Trash2 className="w-4 h-4" /> {isDeleting ? "Deleting..." : "Delete Post"}
                  </button>
                </>
              ) : profile?.role === "admin" ? (
                <>
                  <button onClick={() => { setIsEditingPost(true); setEditPostText(post.content); setShowMenu(false); }} className="w-full px-4 py-3 text-left text-sm text-slate-300 hover:bg-slate-800 hover:text-white transition-colors flex items-center gap-2">
                    <Edit2 className="w-4 h-4" /> Edit Post
                  </button>
                  <button onClick={handleDeletePost} disabled={isDeleting} className="w-full px-4 py-3 text-left text-sm text-red-400 hover:bg-slate-800 hover:text-red-300 transition-colors flex items-center gap-2 disabled:opacity-50">
                    <Trash2 className="w-4 h-4" /> {isDeleting ? "Deleting..." : "Delete Post"}
                  </button>
                </>
              ) : (
                <>
                  <button onClick={handleReportPost} className="w-full px-4 py-3 text-left text-sm text-slate-300 hover:bg-slate-800 hover:text-white transition-colors flex items-center gap-2">
                    <Flag className="w-4 h-4" /> Report Post
                  </button>
                  <button onClick={handleBlockUser} className="w-full px-4 py-3 text-left text-sm text-rose-400 hover:bg-slate-800 hover:text-rose-300 transition-colors flex items-center gap-2 border-t border-white/5">
                    <X className="w-4 h-4" /> Block User
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Body */}
      {isEditingPost ? (
        <div className="mb-4">
          <textarea
            value={editPostText}
            onChange={(e) => setEditPostText(e.target.value)}
            className="neo-input w-full min-h-[100px] resize-none bg-slate-900/40 text-sm text-slate-200 p-3 rounded-xl border border-brand/50 focus:outline-none focus:ring-1 focus:ring-brand"
            disabled={isSavingEdit}
          />
          <div className="flex justify-end gap-2 mt-2">
            <button 
              onClick={() => setIsEditingPost(false)}
              disabled={isSavingEdit}
              className="px-3 py-1.5 text-xs font-semibold text-slate-400 hover:text-white transition-colors rounded-lg hover:bg-slate-800"
            >
              Cancel
            </button>
            <button 
              onClick={handleSavePostEdit}
              disabled={isSavingEdit || !editPostText.trim()}
              className="px-3 py-1.5 text-xs font-semibold bg-brand text-white rounded-lg hover:bg-brand/80 transition-colors flex items-center gap-1"
            >
              {isSavingEdit ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
              Save
            </button>
          </div>
        </div>
      ) : (
        <div className="mb-3 text-sm text-slate-200 leading-snug whitespace-pre-wrap">
          {post.content.length > 220 && !isExpanded ? (
            <>
              <span>
                {post.content.slice(0, 220).split(/(@[a-zA-Z0-9_]+)/g).map((part, index) =>
                  part.startsWith("@") ? (
                    <Link
                      key={`mention-short-${index}`}
                      href={`/profile?username=${encodeURIComponent(part.slice(1).trim())}`}
                      className="text-brand font-semibold hover:underline"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {part}
                    </Link>
                  ) : (
                    <span key={`text-short-${index}`}>{part}</span>
                  )
                )}
                ...{" "}
              </span>
              <button
                type="button"
                onClick={() => setIsExpanded(true)}
                className="text-purple-400 hover:text-purple-300 font-bold text-xs hover:underline inline-block ml-1"
              >
                See More
              </button>
            </>
          ) : (
            <>
              <span>
                {post.content.split(/(@[a-zA-Z0-9_]+)/g).map((part, index) =>
                  part.startsWith("@") ? (
                    <Link
                      key={`mention-full-${index}`}
                      href={`/profile?username=${encodeURIComponent(part.slice(1).trim())}`}
                      className="text-brand font-semibold hover:underline"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {part}
                    </Link>
                  ) : (
                    <span key={`text-full-${index}`}>{part}</span>
                  )
                )}{" "}
              </span>
              {post.content.length > 220 && (
                <button
                  type="button"
                  onClick={() => setIsExpanded(false)}
                  className="text-slate-400 hover:text-white font-bold text-xs hover:underline inline-block ml-1"
                >
                  Show Less
                </button>
              )}
            </>
          )}
        </div>
      )}

      {/* Image Attachment(s) */}
      {(post.images && post.images.length > 1) ? (
        <div className={`mb-3 grid gap-1.5 rounded-xl overflow-hidden border border-white/5 bg-black/20 ${
          post.images.length === 2 ? "grid-cols-2" : "grid-cols-2"
        }`}>
          {post.images.slice(0, 4).map((imgSrc, idx) => (
            <div
              key={`${post.id}-img-${idx}`}
              className={`relative overflow-hidden bg-slate-900/60 cursor-pointer ${
                post.images!.length === 3 && idx === 0 ? "col-span-2 max-h-64" : "h-44 sm:h-52"
              }`}
              onClick={() => openLightbox(post.images!, idx)}
            >
              <img
                src={imgSrc}
                alt={`Post attachment ${idx + 1}`}
                className="w-full h-full object-cover hover:opacity-95 transition-opacity"
                loading="lazy"
                decoding="async"
              />
            </div>
          ))}
        </div>
      ) : (post.imageUrl || (post.images && post.images[0])) && (
        <div className="mb-3 rounded-xl overflow-hidden border border-white/5 bg-black/20 max-h-72 sm:max-h-80 flex items-center justify-center">
          <img 
            src={post.imageUrl || post.images![0]} 
            alt="Post attachment" 
            className="max-w-full max-h-72 sm:max-h-80 object-cover cursor-pointer hover:opacity-95 transition-opacity w-full"
            loading="lazy"
              decoding="async"
            onClick={() => openLightbox([post.imageUrl || post.images![0]])}
          />
        </div>
      )}

      {/* Video Attachment */}
      {post.videoUrl && (
        <div className="mb-3 rounded-xl overflow-hidden border border-white/5 bg-black/40 max-h-80 flex items-center justify-center">
          <video 
            src={post.videoUrl} 
            controls
            playsInline
            preload="metadata"
            className="w-full max-h-80 rounded-xl"
          />
        </div>
      )}

      {/* Document Attachment */}
      {post.documentUrl && (
        <div className="mb-3">
          <a 
            href={post.documentUrl} 
            target="_blank" 
            rel="noopener noreferrer"
            className="flex items-center justify-between p-3 rounded-xl border border-white/10 bg-slate-800/40 hover:bg-slate-800/80 transition-colors group"
          >
            <div className="flex items-center gap-3 overflow-hidden">
              <div className="w-9 h-9 rounded-lg bg-rose-500/20 text-rose-400 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                <FileText className="w-4 h-4" />
              </div>
              <div className="flex flex-col min-w-0">
                <span className="text-xs font-bold text-white truncate">{post.documentName || "Document"}</span>
                <span className="text-[11px] text-slate-400">Click to view/download</span>
              </div>
            </div>
            <div className="w-7 h-7 rounded-full bg-slate-700 flex items-center justify-center text-slate-300 group-hover:bg-purple-600 group-hover:text-white transition-colors shrink-0">
              <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>
            </div>
          </a>
        </div>
      )}

      {/* Interactive Poll Widget */}
      {post.poll && (
        <div className="mb-3 p-3.5 rounded-2xl bg-slate-950/60 border border-purple-500/20 space-y-2.5">
          <div className="flex items-center justify-between">
            <h4 className="font-bold text-white text-xs sm:text-sm flex items-center gap-2">
              <BarChart2 className="w-4 h-4 text-purple-400 shrink-0" />
              <span>{post.poll.question}</span>
            </h4>
            <span className="text-[10px] font-semibold text-purple-300 px-2 py-0.5 rounded-full bg-purple-500/10 border border-purple-500/20">
              {post.poll.totalVotes || 0} {post.poll.totalVotes === 1 ? 'vote' : 'votes'}
            </span>
          </div>

          <div className="space-y-2">
            {post.poll.options.map((option) => {
              const hasVoted = profile ? option.votes.includes(profile.uid) : false;
              const percentage = post.poll!.totalVotes > 0 
                ? Math.round((option.votes.length / post.poll!.totalVotes) * 100) 
                : 0;

              return (
                <button
                  key={option.id}
                  onClick={async () => {
                    if (!profile) {
                      promptGuestAuth("vote in polls");
                      return;
                    }
                    await votePoll(post.id, option.id, profile.uid);
                  }}
                  className={`w-full relative overflow-hidden p-2.5 rounded-xl text-left border transition-all ${
                    hasVoted 
                      ? "bg-purple-900/30 border-purple-500/50 text-white font-bold" 
                      : "bg-slate-900/70 hover:bg-slate-800/80 border-white/5 text-slate-200"
                  }`}
                >
                  {/* Progress Fill Bar */}
                  <div 
                    className="absolute top-0 bottom-0 left-0 bg-purple-600/20 transition-all duration-500" 
                    style={{ width: `${percentage}%` }}
                  />

                  <div className="relative z-10 flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2 truncate font-medium">
                      {hasVoted && <CheckCircle2 className="w-3.5 h-3.5 text-purple-400 shrink-0" />}
                      <span className="truncate">{option.text}</span>
                    </span>
                    <span className="font-bold text-slate-300 ml-2 shrink-0">{percentage}%</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Action Bar */}
      <div className="flex items-center gap-4 sm:gap-6 pt-2.5 border-t border-white/5 text-xs text-slate-400">
        <div className="flex items-center gap-1.5">
          <button 
            onClick={handleLike}
            disabled={!profile || isLiking}
            className={`flex items-center transition-all group ${
              isLiked ? "text-red-500" : "text-slate-400 hover:text-red-400"
            } ${isLiking ? "opacity-50 cursor-not-allowed" : ""}`}
            title="Like Post"
          >
            <div className={`p-1.5 rounded-full ${isLiked ? 'bg-red-500/10 text-red-500 border border-red-500/30' : 'bg-slate-800/40 hover:bg-slate-800'}`}>
              <Heart className={`w-3.5 h-3.5 transition-transform group-hover:scale-110 ${isLiked ? 'fill-current' : ''}`} />
            </div>
          </button>
          <button 
            onClick={handleOpenLikesModal} 
            className="text-xs font-semibold text-slate-400 hover:text-white transition-colors hover:underline px-0.5 cursor-pointer"
            title="See who liked this"
          >
            {likeCount}
          </button>
        </div>

        <button 
          onClick={() => setShowComments(!showComments)}
          className="flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-purple-300 transition-all group"
        >
          <div className="p-1.5 rounded-full bg-slate-800/40 group-hover:bg-slate-800">
            <MessageCircle className="w-3.5 h-3.5 transition-transform group-hover:scale-110" />
          </div>
          <span>{post.commentsCount || 0}</span>
        </button>

        <button 
          onClick={handleShare}
          className="flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-emerald-400 transition-all group"
        >
          <div className="p-1.5 rounded-full bg-slate-800/40 group-hover:bg-slate-800">
            <Share2 className="w-3.5 h-3.5 transition-transform group-hover:scale-110" />
          </div>
          <span className="hidden sm:inline">Share</span>
        </button>
        
        <button 
          onClick={handleSave}
          disabled={!profile || isSaving}
          className={`flex items-center gap-1.5 text-xs font-medium transition-all group ml-auto ${
            isSaved ? "text-amber-400" : "text-slate-400 hover:text-amber-400"
          }`}
        >
          <div className={`p-1.5 rounded-full ${isSaved ? 'bg-amber-400/10 text-amber-400 border border-amber-400/30' : 'bg-slate-800/40 hover:bg-slate-800'}`}>
            <Bookmark className={`w-3.5 h-3.5 transition-transform group-hover:scale-110 ${isSaved ? 'fill-current' : ''}`} />
          </div>
        </button>
      </div>

      {/* Comments Section */}
      {showComments && (
        <div className="mt-4 pt-4 border-t border-white/5 animate-in fade-in slide-in-from-top-2">
          {comments.length > 0 ? (
            <div className="space-y-4 mb-4">
              {comments
                .filter((comment) => !comment.replyToId)
                .map((comment) => renderComment(comment))}
            </div>
          ) : (
            <div className="text-center text-sm text-slate-500 py-2">
              No comments yet. Be the first to start the conversation!
            </div>
          )}

          {/* Replying To Banner */}
          {replyingTo && (
            <div className="mt-3 mb-2 flex items-center justify-between gap-2 px-3.5 py-2 rounded-xl bg-purple-950/40 border border-purple-500/30 text-xs animate-in fade-in slide-in-from-bottom-1">
              <div className="flex items-center gap-2 min-w-0">
                <Reply className="w-3.5 h-3.5 text-brand shrink-0" />
                <span className="text-slate-300 truncate">
                  Replying to{" "}
                  <strong className="text-white">
                    {replyingTo.handle ? `@${replyingTo.handle}` : replyingTo.name}
                  </strong>
                </span>
              </div>
              <button
                type="button"
                onClick={() => setReplyingTo(null)}
                className="p-1 rounded-full text-slate-400 hover:text-white hover:bg-white/10 transition-colors shrink-0"
                aria-label="Cancel reply"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Add Comment Input */}
          <form onSubmit={handleAddComment} className="flex gap-2 items-center mt-3">
            <UserAvatar src={profile?.avatar} name={profile?.fullName} className="w-9 h-9 sm:w-10 sm:h-10 shadow-md shrink-0" textClassName="text-sm font-bold" />

            <div className="relative flex-1 min-w-0">
              {mentionQuery !== null && (
                <div className="absolute bottom-full left-0 right-0 mb-2 max-h-64 overflow-y-auto rounded-2xl border border-white/10 bg-slate-900/95 backdrop-blur-xl shadow-[0_16px_40px_rgba(0,0,0,0.8)] z-50 divide-y divide-white/5 custom-scrollbar">
                  <div className="p-2 px-3 text-[11px] font-bold text-slate-400 uppercase tracking-wider flex items-center justify-between bg-slate-950/80 sticky top-0 z-10 border-b border-white/5">
                    <span className="flex items-center gap-1.5 text-purple-300">
                      <AtSign className="w-3.5 h-3.5 text-brand" /> Mention Member
                    </span>
                    {!isLoadingMentionUsers && (
                      <span className="text-[10px] text-slate-500 font-normal">
                        {filteredMentionUsers.length} match{filteredMentionUsers.length === 1 ? "" : "es"}
                      </span>
                    )}
                  </div>
                  {isLoadingMentionUsers ? (
                    <div className="px-4 py-3 text-xs text-slate-400 flex items-center gap-2">
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-brand" />
                      <span>Finding members...</span>
                    </div>
                  ) : filteredMentionUsers.length > 0 ? (
                    filteredMentionUsers.map((mentionUser) => (
                      <button
                        key={mentionUser.uid}
                        type="button"
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => handleSelectMention(mentionUser)}
                        className="w-full flex items-center gap-3 px-3.5 py-2.5 text-left hover:bg-white/5 active:bg-white/10 transition-colors"
                      >
                        <UserAvatar
                          src={mentionUser.avatar}
                          name={mentionUser.fullName || mentionUser.username}
                          className="w-8 h-8 shrink-0"
                          textClassName="text-xs font-bold"
                        />
                        <span className="flex-1 min-w-0">
                          <span className="block text-sm font-bold text-white truncate">
                            {mentionUser.fullName}
                          </span>
                          <span className="block text-xs text-brand font-medium truncate">
                            @{mentionUser.username?.trim()}
                          </span>
                        </span>
                      </button>
                    ))
                  ) : (
                    <div className="px-4 py-3 text-xs text-slate-400">
                      No matching members found.
                    </div>
                  )}
                </div>
              )}

              <input
                ref={commentInputRef}
                type="text"
                value={commentText}
                onChange={(e) => handleCommentInputChange(e.target.value)}
                onBlur={() => {
                  // Allow suggestion clicks to complete before closing the list.
                  window.setTimeout(() => {
                    setMentionQuery(null);
                    setMentionStart(null);
                    setMentionEnd(null);
                  }, 150);
                }}
                placeholder={replyingTo ? `Write a reply to ${replyingTo.name}... (type @ to mention)` : "Write a comment... (type @ to mention)"}
                className="w-full bg-slate-900/50 border border-white/10 rounded-full px-4 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-brand/50"
                disabled={isCommenting}
              />
            </div>

            <button
              type="submit"
              disabled={!commentText.trim() || isCommenting}
              className="p-2 rounded-full bg-brand/20 text-brand hover:bg-brand/30 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
      {/* Auth Required Modal */}
      {authModalOpen && (
        <AuthRequiredModal 
          isOpen={authModalOpen} 
          onClose={() => setAuthModalOpen(false)} 
          title={`Sign in to ${authActionName}`} 
        />
      )}

      {/* Likes Modal */}
      {isLikesModalOpen && mounted && createPortal(
        <div 
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm animate-in fade-in"
          onClick={() => setIsLikesModalOpen(false)}
        >
          <div 
            className="bg-slate-900 border border-white/10 rounded-3xl w-full max-w-sm mx-4 overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between items-center p-4 border-b border-white/10 bg-slate-800/50">
              <h3 className="text-lg font-bold text-white">Likes</h3>
              <button onClick={() => setIsLikesModalOpen(false)} className="text-slate-400 hover:text-white p-1 rounded-full hover:bg-white/5">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 max-h-[60vh] overflow-y-auto no-scrollbar space-y-4">
              {isLoadingLikes ? (
                <div className="flex justify-center py-8">
                  <Loader2 className="w-6 h-6 text-brand animate-spin" />
                </div>
              ) : likesUsers.length > 0 ? (
                likesUsers.map(u => (
                  <Link href={`/profile?uid=${u.uid}`} key={u.uid} onClick={() => setIsLikesModalOpen(false)} className="flex items-center gap-3 group">
                    <UserAvatar src={u.avatar} name={u.fullName} className="w-10 h-10 shrink-0" textClassName="text-sm font-bold" />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1">
                        <p className="text-white font-semibold text-sm truncate group-hover:text-brand transition-colors">{u.fullName}</p>
                        <VerifiedBadge tier={(u as any)?.subscriptionTier} />
                      </div>
                      <p className="text-slate-400 text-xs truncate">@{u.username}</p>
                    </div>
                  </Link>
                ))
              ) : (
                <p className="text-center text-slate-500 py-4 text-sm">No likes yet.</p>
              )}
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}




