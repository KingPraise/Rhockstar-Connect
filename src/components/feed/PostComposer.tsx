"use client";

import UserAvatar from "@/components/ui/UserAvatar";
import PhotoEditor from "@/components/media/PhotoEditor";
import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import {
  Image as ImageIcon,
  Send,
  X,
  Loader2,
  Sparkles,
  AlertCircle,
  FileText,
  BarChart2,
  Plus,
  Video,
  AtSign,
  Maximize2,
} from "lucide-react";
import { useAuthStore } from "@/store/useAuthStore";
import { createPost, PollData } from "@/lib/services/posts";
import { getAllUsers, type UserBasic } from "@/lib/services/users";
import toast from "react-hot-toast";

const MAX_POST_CHARS = 60000;
const MAX_POST_IMAGES = 4;
const POST_DRAFT_KEY = "rhockstar_post_draft";

interface ImageAttachment {
  file: File;
  previewUrl: string;
}

export default function PostComposer() {
  const { profile, isLoading } = useAuthStore();

  const [isComposerOpen, setIsComposerOpen] = useState(false);
  const [content, setContent] = useState(() => {
    if (typeof window === "undefined") return "";
    try {
      return localStorage.getItem(POST_DRAFT_KEY) || "";
    } catch {
      return "";
    }
  });
  const [imageAttachments, setImageAttachments] = useState<ImageAttachment[]>([]);
  const [mediaFile, setMediaFile] = useState<File | null>(null);

  // Mention State
  const [mentionUsers, setMentionUsers] = useState<UserBasic[]>([]);
  const [mentionQuery, setMentionQuery] = useState<string | null>(null);
  const [mentionStart, setMentionStart] = useState<number | null>(null);
  const [mentionEnd, setMentionEnd] = useState<number | null>(null);
  const mentionUsersRequestedRef = useRef(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const [mediaPreview, setMediaPreview] = useState<{
    url: string;
    type: "video" | "document";
    name?: string;
  } | null>(null);

  // Controls the full-screen photo editor for a specific image index (or newly added image).
  const [editingImage, setEditingImage] = useState<{ file: File; index: number | null } | null>(null);

  const [isPosting, setIsPosting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const imageInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const docInputRef = useRef<HTMLInputElement>(null);

  // Poll state
  const [showPollBuilder, setShowPollBuilder] = useState(false);
  const [pollQuestion, setPollQuestion] = useState("");
  const [pollOptions, setPollOptions] = useState<string[]>(["", ""]);

  // Focus textarea when notepad modal opens
  useEffect(() => {
    if (isComposerOpen) {
      const timer = setTimeout(() => textareaRef.current?.focus(), 80);
      return () => clearTimeout(timer);
    }
  }, [isComposerOpen]);

  // Persist draft content so switching to Android gallery never loses unsent text
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      if (content) {
        localStorage.setItem(POST_DRAFT_KEY, content);
      } else {
        localStorage.removeItem(POST_DRAFT_KEY);
      }
    } catch {
      // Ignore storage quota errors
    }
  }, [content]);

  // Close composer cleanly on Android hardware back button
  useEffect(() => {
    const onNativeBack = (e: Event) => {
      if (editingImage) {
        e.preventDefault();
        setEditingImage(null);
      } else if (isComposerOpen && !isPosting) {
        e.preventDefault();
        setIsComposerOpen(false);
      }
    };
    window.addEventListener("rhockstar:back", onNativeBack);
    return () => window.removeEventListener("rhockstar:back", onNativeBack);
  }, [isComposerOpen, isPosting, editingImage]);

  // Support QuickCreate deep-links (?action=photo | ?action=poll | ?action=post)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const action = params.get("action");
    if (!action) return;

    setIsComposerOpen(true);
    if (action === "poll") {
      setShowPollBuilder(true);
    } else if (action === "photo") {
      setTimeout(() => imageInputRef.current?.click(), 180);
    }

    params.delete("action");
    const nextQuery = params.toString();
    const nextUrl = `${window.location.pathname}${nextQuery ? `?${nextQuery}` : ""}${window.location.hash}`;
    window.history.replaceState({}, "", nextUrl);
  }, []);

  const releaseSingleMediaPreview = () => {
    if (mediaPreview?.url) {
      URL.revokeObjectURL(mediaPreview.url);
    }
  };

  const releaseAllImagePreviews = (items: ImageAttachment[]) => {
    items.forEach((item) => URL.revokeObjectURL(item.previewUrl));
  };

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    if (files.length === 0) return;

    setErrorMsg(null);
    // Clear video/doc if switching to images
    if (mediaFile) {
      releaseSingleMediaPreview();
      setMediaFile(null);
      setMediaPreview(null);
    }

    const remainingSlots = MAX_POST_IMAGES - imageAttachments.length;
    if (remainingSlots <= 0) {
      toast.error(`You can attach up to ${MAX_POST_IMAGES} photos per post.`);
      return;
    }

    const accepted = files.slice(0, remainingSlots);
    if (files.length > remainingSlots) {
      toast(`Only ${MAX_POST_IMAGES} photos can be attached per post.`, { icon: "🖼️" });
    }

    // If selecting a single photo when none are attached yet, open PhotoEditor for quick crop/filters
    if (accepted.length === 1 && imageAttachments.length === 0) {
      setIsComposerOpen(true);
      setEditingImage({ file: accepted[0], index: null });
      return;
    }

    const nextItems = accepted.map((file) => ({
      file,
      previewUrl: URL.createObjectURL(file),
    }));
    setImageAttachments((prev) => [...prev, ...nextItems]);
    setIsComposerOpen(true);
  };

  const handleVideoOrDocSelect = (e: React.ChangeEvent<HTMLInputElement>, kind: "video" | "document") => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setErrorMsg(null);
    if (imageAttachments.length > 0) {
      releaseAllImagePreviews(imageAttachments);
      setImageAttachments([]);
    }

    releaseSingleMediaPreview();
    setMediaFile(file);
    setMediaPreview({
      url: kind === "video" ? URL.createObjectURL(file) : "",
      type: kind,
      name: file.name,
    });
    setIsComposerOpen(true);
  };

  const handleEditorConfirm = (editedFile: File) => {
    const previewUrl = URL.createObjectURL(editedFile);
    if (editingImage?.index !== null && editingImage?.index !== undefined) {
      const targetIdx = editingImage.index;
      setImageAttachments((prev) =>
        prev.map((item, idx) => {
          if (idx !== targetIdx) return item;
          URL.revokeObjectURL(item.previewUrl);
          return { file: editedFile, previewUrl };
        })
      );
    } else {
      setImageAttachments((prev) => [...prev, { file: editedFile, previewUrl }]);
    }
    setEditingImage(null);
    setErrorMsg(null);
  };

  const handleEditorClose = () => {
    setEditingImage(null);
  };

  const removeImageAt = (index: number) => {
    setImageAttachments((prev) => {
      const target = prev[index];
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((_, idx) => idx !== index);
    });
  };

  const removeSingleMedia = () => {
    releaseSingleMediaPreview();
    setMediaFile(null);
    setMediaPreview(null);
  };

  const handleAddPollOption = () => {
    if (pollOptions.length < 4) {
      setPollOptions([...pollOptions, ""]);
    }
  };

  const handlePollOptionChange = (index: number, val: string) => {
    const updated = [...pollOptions];
    updated[index] = val;
    setPollOptions(updated);
  };

  const handleRemovePollOption = (index: number) => {
    if (pollOptions.length > 2) {
      setPollOptions(pollOptions.filter((_, i) => i !== index));
    }
  };

  const handleContentChange = (value: string) => {
    if (value.length > MAX_POST_CHARS) {
      value = value.slice(0, MAX_POST_CHARS);
    }
    setContent(value);
    const cursor = textareaRef.current?.selectionStart ?? value.length;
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
      getAllUsers()
        .then((result) => {
          if (result.success && result.users) {
            setMentionUsers(result.users);
          }
        })
        .catch((error) => console.error("Failed to load mention users:", error));
    }
  };

  const handleSelectMention = (selectedUser: UserBasic) => {
    if (mentionStart === null || mentionEnd === null) return;
    const cleanUsername = (selectedUser.username || "").trim();
    const mention = `@${cleanUsername} `;
    const updatedText =
      content.slice(0, mentionStart) +
      mention +
      content.slice(mentionEnd);
    const cursorPosition = mentionStart + mention.length;

    setContent(updatedText);
    setMentionQuery(null);
    setMentionStart(null);
    setMentionEnd(null);

    requestAnimationFrame(() => {
      textareaRef.current?.focus();
      textareaRef.current?.setSelectionRange(cursorPosition, cursorPosition);
    });
  };

  const filteredMentionUsers = mentionQuery === null
    ? []
    : mentionUsers
        .filter((u) =>
          u.uid !== profile?.uid &&
          u.username &&
          (u.username.toLowerCase().includes(mentionQuery.toLowerCase()) ||
           u.fullName?.toLowerCase().includes(mentionQuery.toLowerCase()))
        )
        .slice(0, 6);

  const hasAnyMedia = imageAttachments.length > 0 || Boolean(mediaFile);

  const handlePost = async (e: React.FormEvent) => {
    e.preventDefault();

    if (
      (!content.trim() && !hasAnyMedia && !pollQuestion.trim()) ||
      !profile
    ) {
      return;
    }

    let pollData: PollData | null = null;

    if (showPollBuilder) {
      const validOptions = pollOptions
        .map((option) => option.trim())
        .filter(Boolean);

      if (!pollQuestion.trim() || validOptions.length < 2) {
        setErrorMsg("Poll requires a question and at least 2 options!");
        return;
      }

      pollData = {
        question: pollQuestion.trim(),
        options: validOptions.map((option, index) => ({
          id: `opt_${index + 1}_${Date.now()}`,
          text: option,
          votes: [],
        })),
        totalVotes: 0,
      };
    }

    setIsPosting(true);
    setErrorMsg(null);

    if (typeof navigator !== "undefined" && !navigator.onLine && hasAnyMedia) {
      toast.error("Media uploads require an active internet connection. Please reconnect to attach images.");
      setIsPosting(false);
      return;
    }

    const draftContent = content;
    const filesToUpload = imageAttachments.map((item) => item.file);
    const singleMediaFile = mediaFile;

    // Background media publishing: close composer immediately & notify when live
    if (hasAnyMedia) {
      setContent("");
      setMentionQuery(null);
      setMentionStart(null);
      setMentionEnd(null);
      releaseAllImagePreviews(imageAttachments);
      setImageAttachments([]);
      removeSingleMedia();
      setShowPollBuilder(false);
      setPollQuestion("");
      setPollOptions(["", ""]);
      setIsComposerOpen(false);
      setIsPosting(false);
      try {
        localStorage.removeItem(POST_DRAFT_KEY);
      } catch {}

      const loadingToastId = toast.loading(
        singleMediaFile?.type?.startsWith("video/")
          ? "Uploading video & publishing post in background..."
          : "Publishing your post in background..."
      );

      void createPost(
        profile,
        draftContent,
        singleMediaFile,
        pollData,
        filesToUpload.length > 0 ? filesToUpload : undefined
      )
        .then(async (res) => {
          if (res.success) {
            toast.success("Your post is now live! 🎉", { id: loadingToastId });
            if (res.postId) {
              const { createNotification } = await import("@/lib/services/notifications");
              void createNotification({
                userId: profile.uid,
                type: "mention",
                title: "Post Published",
                message: "Your post and media finished uploading and are now live on the feed.",
                targetId: res.postId,
                link: `/feed?postId=${res.postId}#post-${res.postId}`,
              });
            }
          } else {
            if (draftContent) setContent(draftContent);
            toast.error(res.error || "Failed to publish post.", { id: loadingToastId });
          }
        })
        .catch(() => {
          if (draftContent) setContent(draftContent);
          toast.error("Failed to publish post. Your text draft was restored.", { id: loadingToastId });
        });
      return;
    }

    try {
      const res = await createPost(
        profile,
        draftContent,
        singleMediaFile,
        pollData,
        undefined
      );

      setIsPosting(false);

      if (res.success) {
        setContent("");
        setMentionQuery(null);
        setMentionStart(null);
        setMentionEnd(null);
        try {
          localStorage.removeItem(POST_DRAFT_KEY);
        } catch {}

        setShowPollBuilder(false);
        setPollQuestion("");
        setPollOptions(["", ""]);
        setIsComposerOpen(false);

        toast.success("Post published!");
      } else {
        setErrorMsg(res.error || "Failed to publish post.");
      }
    } catch {
      setIsPosting(false);
      setErrorMsg("An unexpected error occurred.");
    }
  };

  if (isLoading) {
    return (
      <div className="neo-card p-6 mb-6 h-[120px] bg-slate-900/60 rounded-2xl animate-pulse border border-white/5" />
    );
  }

  if (!profile) {
    return (
      <div className="neo-card p-6 mb-6 flex flex-col md:flex-row items-center justify-between gap-4 border border-white/10 bg-slate-900/60 rounded-2xl">
        <div className="flex items-center gap-4">
          <div className="p-3 rounded-full bg-brand/10 text-brand">
            <Sparkles className="w-6 h-6" />
          </div>

          <div>
            <h3 className="font-bold text-white text-base">
              Viewing as Guest
            </h3>

            <p className="text-slate-400 text-xs">
              Log in or sign up to like, comment, share, and connect with professionals.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 w-full md:w-auto">
          <Link
            href="/login"
            className="flex-1 md:flex-initial py-2 px-4 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs text-center transition-all"
          >
            Log In
          </Link>

          <Link
            href="/register"
            className="flex-1 md:flex-initial py-2 px-4 rounded-xl bg-slate-800 text-white font-bold text-xs text-center border border-white/10 hover:bg-slate-700 transition-all"
          >
            Sign Up
          </Link>
        </div>
      </div>
    );
  }

  return (
    <>
      {/* Hidden file inputs shared between compact bar and notepad modal */}
      <input
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        ref={imageInputRef}
        onChange={handleImageSelect}
        disabled={isPosting}
      />
      <input
        type="file"
        accept="video/*,.mp4,.mov,.webm"
        className="hidden"
        ref={videoInputRef}
        onChange={(e) => handleVideoOrDocSelect(e, "video")}
        disabled={isPosting}
      />
      <input
        type="file"
        accept="application/pdf,.pdf,.doc,.docx"
        className="hidden"
        ref={docInputRef}
        onChange={(e) => handleVideoOrDocSelect(e, "document")}
        disabled={isPosting}
      />

      {/* Compact Feed Trigger Card */}
      <div className="neo-card p-3.5 sm:p-4 mb-4 border border-white/5 bg-slate-900/80 rounded-2xl relative z-20 overflow-hidden">
        <div className="flex items-center gap-3 min-w-0">
          <UserAvatar
            src={profile.avatar}
            name={profile.fullName}
            className="w-10 h-10 shrink-0"
            textClassName="text-xs font-bold"
          />

          <button
            type="button"
            onClick={() => setIsComposerOpen(true)}
            className="flex-1 min-w-0 overflow-hidden text-left bg-slate-800/50 hover:bg-slate-800/80 text-sm text-slate-400 px-3.5 sm:px-4 py-3 rounded-xl border border-white/10 transition-colors flex items-center justify-between gap-2"
          >
            <span className="truncate min-w-0">
              {content.trim()
                ? content.trim()
                : `Share an update, story, or opportunity, ${profile.fullName.split(" ")[0]}...`}
            </span>
            <Maximize2 className="w-4 h-4 text-slate-500 shrink-0" />
          </button>
        </div>

        {/* Clearly Labeled Quick Media Buttons */}
        <div className="flex flex-wrap items-center justify-between gap-2 mt-3 pt-3 border-t border-white/5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => imageInputRef.current?.click()}
              className="px-3 py-1.5 rounded-xl bg-slate-800/60 hover:bg-slate-800 text-slate-200 border border-white/5 transition-all flex items-center gap-1.5 text-xs font-semibold"
            >
              <ImageIcon className="w-4 h-4 text-emerald-400" />
              <span>Photos</span>
            </button>

            <button
              type="button"
              onClick={() => videoInputRef.current?.click()}
              className="px-3 py-1.5 rounded-xl bg-slate-800/60 hover:bg-slate-800 text-slate-200 border border-white/5 transition-all flex items-center gap-1.5 text-xs font-semibold"
            >
              <Video className="w-4 h-4 text-purple-400" />
              <span>Video</span>
            </button>

            <button
              type="button"
              onClick={() => docInputRef.current?.click()}
              className="px-3 py-1.5 rounded-xl bg-slate-800/60 hover:bg-slate-800 text-slate-200 border border-white/5 transition-all flex items-center gap-1.5 text-xs font-semibold"
            >
              <FileText className="w-4 h-4 text-sky-400" />
              <span>Document</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setShowPollBuilder(true);
                setIsComposerOpen(true);
              }}
              className="px-3 py-1.5 rounded-xl bg-slate-800/60 hover:bg-slate-800 text-slate-200 border border-white/5 transition-all flex items-center gap-1.5 text-xs font-semibold"
            >
              <BarChart2 className="w-4 h-4 text-amber-400" />
              <span>Poll</span>
            </button>
          </div>
        </div>
      </div>

      {/* Spacious Notepad Modal for Writing & Proofreading */}
      {isComposerOpen && (
        <div
          className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm sm:p-4"
          onClick={() => !isPosting && setIsComposerOpen(false)}
        >
          <form
            onSubmit={handlePost}
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-2xl h-[92dvh] sm:h-auto sm:max-h-[90vh] flex flex-col bg-slate-950 border border-white/10 rounded-t-3xl sm:rounded-2xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150"
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between px-4 sm:px-5 py-3.5 border-b border-white/10 bg-slate-900/90 shrink-0">
              <div className="flex items-center gap-3">
                <UserAvatar
                  src={profile.avatar}
                  name={profile.fullName}
                  className="w-9 h-9 shrink-0"
                  textClassName="text-xs font-bold"
                />
                <div>
                  <p className="text-sm font-bold text-white leading-tight">{profile.fullName}</p>
                  <p className="text-[11px] text-slate-400">@{profile.username} • Post Notepad</p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => !isPosting && setIsComposerOpen(false)}
                className="p-2 rounded-full text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
                aria-label="Close composer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Scrollable Writing Body */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3 custom-scrollbar relative">
              {errorMsg && (
                <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-between text-rose-400 text-xs">
                  <div className="flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                    <span>{errorMsg}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setErrorMsg(null)}
                    className="text-rose-400 hover:text-white transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              <div className="relative">
                <textarea
                  ref={textareaRef}
                  maxLength={MAX_POST_CHARS}
                  className="w-full min-h-[240px] sm:min-h-[280px] resize-y bg-slate-900/60 text-[15px] leading-relaxed text-slate-100 placeholder:text-slate-500 p-4 rounded-xl border border-white/10 focus:outline-none focus:border-purple-500/60"
                  placeholder={`Write your story, article, or update, ${profile.fullName.split(" ")[0]}... (type @ to mention someone)`}
                  value={content}
                  onChange={(e) => handleContentChange(e.target.value)}
                  disabled={isPosting}
                />

                {/* Mention Suggestions Popover */}
                {filteredMentionUsers.length > 0 && (
                  <div className="mt-2 bg-slate-900/95 backdrop-blur-xl border border-white/10 rounded-2xl shadow-2xl z-50 max-h-60 overflow-y-auto divide-y divide-white/5 custom-scrollbar">
                    <div className="p-2.5 px-3.5 text-[11px] font-bold text-slate-400 uppercase tracking-wider flex items-center justify-between bg-slate-950/80 sticky top-0 z-10 border-b border-white/5">
                      <span className="flex items-center gap-1.5 text-purple-300">
                        <AtSign className="w-3.5 h-3.5 text-brand" /> Mention Member
                      </span>
                      <span className="text-[10px] text-slate-500 font-normal">
                        {filteredMentionUsers.length} available
                      </span>
                    </div>
                    {filteredMentionUsers.map((user) => (
                      <button
                        key={user.uid}
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => handleSelectMention(user)}
                        className="w-full p-3 px-3.5 flex items-center gap-3 hover:bg-white/5 active:bg-white/10 transition-colors text-left"
                      >
                        <UserAvatar
                          src={user.avatar}
                          name={user.fullName || user.username}
                          className="w-9 h-9 shrink-0 shadow-sm"
                          textClassName="text-xs font-bold"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-bold text-white truncate">{user.fullName}</p>
                          <p className="text-xs text-brand truncate font-medium">@{user.username}</p>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Character Counter */}
              <div className="flex justify-end">
                <span className={`text-[11px] font-medium ${content.length > MAX_POST_CHARS * 0.9 ? "text-amber-400" : "text-slate-500"}`}>
                  {content.length.toLocaleString()} / {MAX_POST_CHARS.toLocaleString()} characters
                </span>
              </div>

              {/* Poll Builder */}
              {showPollBuilder && (
                <div className="p-3 rounded-xl bg-purple-950/30 border border-purple-500/30 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-purple-300 flex items-center gap-1.5">
                      <BarChart2 className="w-3.5 h-3.5 text-purple-400" />
                      Create Community Poll
                    </span>

                    <button
                      type="button"
                      onClick={() => setShowPollBuilder(false)}
                      className="text-slate-400 hover:text-white text-xs"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <input
                    type="text"
                    placeholder="Ask a question..."
                    value={pollQuestion}
                    onChange={(e) => setPollQuestion(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-900 text-xs text-white rounded-lg border border-white/10 focus:outline-none focus:border-purple-500"
                  />

                  <div className="space-y-2">
                    {pollOptions.map((option, index) => (
                      <div key={index} className="flex items-center gap-2">
                        <input
                          type="text"
                          placeholder={`Option ${index + 1}`}
                          value={option}
                          onChange={(e) => handlePollOptionChange(index, e.target.value)}
                          className="flex-1 px-3 py-2 bg-slate-900 text-xs text-white rounded-lg border border-white/10 focus:outline-none focus:border-purple-500"
                        />

                        {pollOptions.length > 2 && (
                          <button
                            type="button"
                            onClick={() => handleRemovePollOption(index)}
                            className="text-rose-400 hover:text-rose-300 p-1"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>

                  {pollOptions.length < 4 && (
                    <button
                      type="button"
                      onClick={handleAddPollOption}
                      className="text-xs text-purple-400 hover:text-purple-300 font-semibold flex items-center gap-1 pt-1"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add Option
                    </button>
                  )}
                </div>
              )}

              {/* Multiple Image Previews */}
              {imageAttachments.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span>{imageAttachments.length} / {MAX_POST_IMAGES} photos attached</span>
                    {imageAttachments.length < MAX_POST_IMAGES && (
                      <button
                        type="button"
                        onClick={() => imageInputRef.current?.click()}
                        className="text-emerald-400 hover:text-emerald-300 font-semibold flex items-center gap-1"
                      >
                        <Plus className="w-3.5 h-3.5" /> Add more photos
                      </button>
                    )}
                  </div>
                  <div className={`grid gap-2 ${imageAttachments.length === 1 ? "grid-cols-1 max-w-sm" : "grid-cols-2"}`}>
                    {imageAttachments.map((item, idx) => (
                      <div key={`${item.file.name}-${idx}`} className="relative rounded-xl overflow-hidden border border-white/10 bg-slate-900">
                        <img
                          src={item.previewUrl}
                          alt={`Upload preview ${idx + 1}`}
                          className="w-full h-44 object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => setEditingImage({ file: item.file, index: idx })}
                          className="absolute top-2 right-10 px-2.5 py-1 bg-black/70 hover:bg-black/90 text-white rounded-full text-xs font-semibold flex items-center gap-1 backdrop-blur-sm shadow-md border border-white/15 transition-all"
                          title="Edit photo"
                        >
                          <Sparkles className="w-3.5 h-3.5 text-purple-400" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => removeImageAt(idx)}
                          className="absolute top-2 right-2 p-1.5 bg-black/60 rounded-full text-white hover:bg-black/80 transition-colors backdrop-blur-sm shadow-md"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Video or Document Preview */}
              {mediaPreview && (
                <div className="relative rounded-xl overflow-hidden border border-white/10 w-full max-w-sm">
                  {mediaPreview.type === "video" ? (
                    <video
                      src={mediaPreview.url}
                      controls
                      className="w-full max-h-56 object-cover rounded-xl"
                    />
                  ) : (
                    <div className="flex items-center gap-3 p-4 bg-slate-800/80">
                      <div className="w-10 h-10 rounded-lg bg-rose-500/20 text-rose-400 flex items-center justify-center shrink-0">
                        <FileText className="w-5 h-5" />
                      </div>

                      <span className="text-sm font-medium text-white truncate pr-6">
                        {mediaPreview.name}
                      </span>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={removeSingleMedia}
                    className="absolute top-2 right-2 p-1.5 bg-black/60 rounded-full text-white hover:bg-black/80 transition-colors backdrop-blur-sm shadow-md"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>

            {/* Modal Footer with Visible Media Buttons + Submit */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-5 py-3 border-t border-white/10 bg-slate-900/90 shrink-0">
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                <button
                  type="button"
                  onClick={() => imageInputRef.current?.click()}
                  disabled={isPosting}
                  className="px-2.5 py-2 rounded-xl bg-slate-800/70 text-slate-200 hover:bg-slate-800 transition-all flex items-center gap-1.5 text-xs font-semibold"
                >
                  <ImageIcon className="w-4 h-4 text-emerald-400" />
                  <span>Photos</span>
                </button>

                <button
                  type="button"
                  onClick={() => videoInputRef.current?.click()}
                  disabled={isPosting}
                  className="px-2.5 py-2 rounded-xl bg-slate-800/70 text-slate-200 hover:bg-slate-800 transition-all flex items-center gap-1.5 text-xs font-semibold"
                >
                  <Video className="w-4 h-4 text-purple-400" />
                  <span>Video</span>
                </button>

                <button
                  type="button"
                  onClick={() => docInputRef.current?.click()}
                  disabled={isPosting}
                  className="px-2.5 py-2 rounded-xl bg-slate-800/70 text-slate-200 hover:bg-slate-800 transition-all flex items-center gap-1.5 text-xs font-semibold"
                >
                  <FileText className="w-4 h-4 text-sky-400" />
                  <span>Doc</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowPollBuilder(!showPollBuilder)}
                  disabled={isPosting}
                  className={`px-2.5 py-2 rounded-xl transition-all flex items-center gap-1.5 text-xs font-semibold ${
                    showPollBuilder
                      ? "bg-purple-600/30 text-purple-300 border border-purple-500/40"
                      : "bg-slate-800/70 text-slate-200 hover:bg-slate-800"
                  }`}
                >
                  <BarChart2 className="w-4 h-4 text-amber-400" />
                  <span>Poll</span>
                </button>
              </div>

              <button
                type="submit"
                disabled={
                  (!content.trim() &&
                    !hasAnyMedia &&
                    !(showPollBuilder && pollQuestion.trim())) ||
                  isPosting
                }
                className="px-5 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-1.5 shadow-lg shadow-purple-600/20 transition-all ml-auto"
              >
                {isPosting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <>
                    <span>Post</span>
                    <Send className="w-3.5 h-3.5" />
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Full-screen editor is rendered outside the composer container. */}
      {editingImage && (
        <PhotoEditor
          image={editingImage.file}
          onConfirm={handleEditorConfirm}
          onClose={handleEditorClose}
        />
      )}
    </>
  );
}
