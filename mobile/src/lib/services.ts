import {
  addDoc,
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db } from './firebase';
import { dispatchPushNotification, uploadMediaToCloudinary } from './api';
import { awardUserXP } from './gamification';
import { toMillis } from './age';
import type { UserProfile } from '../store/useAuthStore';

// -------------------- TYPES --------------------

export interface PostComment {
  id: string;
  userId: string;
  // Canonical Web/PWA shape:
  user?: {
    name?: string;
    handle?: string;
    avatar?: string;
    subscriptionTier?: string;
  };
  content?: string;
  // Legacy mobile shape (read fallback):
  userName?: string;
  userHandle?: string;
  userAvatar?: string;
  text?: string;
  replyToId?: string;
  isHidden?: boolean;
  createdAt: number | string | unknown;
}

export function normalizeComment(raw: PostComment) {
  return {
    id: raw.id,
    userId: raw.userId,
    name: raw.user?.name || raw.userName || 'Member',
    handle: raw.user?.handle || raw.userHandle || '',
    avatar: raw.user?.avatar || raw.userAvatar || '',
    tier: raw.user?.subscriptionTier || '',
    content: raw.content || raw.text || '',
    replyToId: raw.replyToId,
    isHidden: Boolean(raw.isHidden),
    createdAt: raw.createdAt,
  };
}

export interface PollOption {
  id: string;
  text: string;
  votes: string[];
}

export interface PollData {
  question: string;
  options: PollOption[];
  totalVotes: number;
}

export interface Post {
  id: string;
  userId: string;
  user: {
    name: string;
    handle: string;
    avatar: string;
    subscriptionTier?: string;
  };
  content: string;
  imageUrl?: string;
  images?: string[];
  videoUrl?: string;
  documentUrl?: string;
  documentName?: string;
  poll?: PollData;
  createdAt: unknown;
  likes: string[];
  commentsCount: number;
  comments?: PostComment[];
}

export interface JobListing {
  id: string;
  title: string;
  company: string;
  companyId?: string;
  location: string;
  type: 'Full-time' | 'Part-time' | 'Contract' | 'Remote' | 'Internship';
  salary: string;
  description: string;
  postedAt: unknown;
  logo: string;
  applicantsCount?: number;
  status?: 'open' | 'filled';
}

export interface JobApplication {
  id: string;
  jobId: string;
  jobTitle?: string;
  company?: string;
  logo?: string;
  employerId?: string;
  applicantId: string;
  applicantName: string;
  applicantAvatar?: string;
  applicantTitle?: string;
  coverLetter?: string;
  resumeUrl?: string;
  status: string;
  appliedAt: unknown;
}

export interface Advertisement {
  id: string;
  companyId: string;
  companyName: string;
  companyLogo?: string;
  companyEmail?: string;
  title: string;
  content: string;
  mediaUrl?: string;
  mediaType?: 'image' | 'video';
  ctaText: string;
  targetUrl: string;
  status: 'pending' | 'approved' | 'rejected' | 'active' | 'paused' | 'expired';
  rejectionReason?: string;
  price?: number;
  currency?: string;
  durationDays?: number;
  viewsCount?: number;
  clicksCount?: number;
  createdAt?: unknown;
}

export interface ChatThread {
  id: string;
  participants: string[];
  lastMessage: string;
  lastMessageTime: unknown;
  unreadCount?: Record<string, number>;
  archivedFor?: string[];
  deletedFor?: string[];
  typingStatus?: Record<string, boolean>;
}

export interface ChatMessage {
  id: string;
  chatId: string;
  senderId: string;
  senderName?: string;
  senderAvatar?: string;
  text: string;
  type?: 'text' | 'image' | 'audio' | 'document';
  mediaUrl?: string;
  documentName?: string;
  status?: 'sent' | 'delivered' | 'read';
  replyToId?: string;
  replyToText?: string;
  isEdited?: boolean;
  isDeleted?: boolean;
  deletedForMe?: string[];
  reactions?: Record<string, string[]>;
  createdAt: unknown;
}

export interface Community {
  id: string;
  name: string;
  description?: string;
  category?: string;
  image?: string;
  members?: string[];
  membersCount?: number;
  lastMessage?: string;
  lastMessageTime?: unknown;
}

export interface AppNotification {
  id: string;
  userId: string;
  type: 'match' | 'message' | 'connection' | 'job' | 'like' | 'comment' | 'mention' | 'follow' | 'subscription';
  title: string;
  message: string;
  read: boolean;
  createdAt: unknown;
  link?: string;
  targetId?: string;
  senderId?: string;
  senderName?: string;
  senderAvatar?: string;
}

// -------------------- NOTIFICATIONS --------------------

export async function createNotification(
  notif: Omit<AppNotification, 'id' | 'read' | 'createdAt'>
) {
  try {
    const clean = Object.fromEntries(
      Object.entries({ ...notif, read: false, createdAt: serverTimestamp() }).filter(
        ([, v]) => v !== undefined
      )
    );
    await addDoc(collection(db, 'notifications'), clean);
  } catch {
    // Non-fatal
  }
}

export function subscribeToNotifications(
  userId: string,
  cb: (items: AppNotification[]) => void
) {
  const q = query(collection(db, 'notifications'), where('userId', '==', userId));
  return onSnapshot(q, (snap) => {
    const items = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as AppNotification);
    items.sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
    cb(items);
  });
}

export async function markNotificationRead(id: string) {
  await updateDoc(doc(db, 'notifications', id), { read: true }).catch(() => {});
}

export async function markAllNotificationsRead(userId: string) {
  const q = query(
    collection(db, 'notifications'),
    where('userId', '==', userId),
    where('read', '==', false)
  );
  const snap = await getDocs(q);
  await Promise.all(snap.docs.map((d) => updateDoc(d.ref, { read: true }).catch(() => {})));
}

// -------------------- USERS --------------------

export async function fetchAllUsers(): Promise<UserProfile[]> {
  try {
    const snap = await getDocs(query(collection(db, 'users'), limit(120)));
    return snap.docs.map((d) => ({ uid: d.id, ...d.data() }) as UserProfile);
  } catch {
    return [];
  }
}

export async function fetchAllUsersAdmin(): Promise<UserProfile[]> {
  try {
    const snap = await getDocs(collection(db, 'users'));
    const list = snap.docs.map((d) => ({ uid: d.id, ...d.data() }) as UserProfile);
    list.sort((a, b) => toMillis((b as { createdAt?: unknown }).createdAt) - toMillis((a as { createdAt?: unknown }).createdAt));
    return list;
  } catch {
    return [];
  }
}

export async function fetchAllJobsAdmin(): Promise<JobListing[]> {
  try {
    const snap = await getDocs(collection(db, 'jobs'));
    const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as JobListing);
    list.sort((a, b) => toMillis(b.postedAt) - toMillis(a.postedAt));
    return list;
  } catch {
    return [];
  }
}

export async function fetchUserById(uid: string): Promise<UserProfile | null> {
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    return snap.exists() ? ({ uid: snap.id, ...snap.data() } as UserProfile) : null;
  } catch {
    return null;
  }
}

export async function updateUserProfile(uid: string, updates: Partial<UserProfile>) {
  try {
    await updateDoc(doc(db, 'users', uid), updates as Record<string, unknown>);
    return { success: true };
  } catch (err) {
    return { success: false, error: (err as Error).message };
  }
}

// -------------------- POSTS & FEED --------------------

export function subscribeToFeed(limitCount: number, cb: (posts: Post[]) => void) {
  const q = query(
    collection(db, 'posts'),
    orderBy('createdAt', 'desc'),
    limit(limitCount)
  );
  return onSnapshot(
    q,
    (snap) => {
      const posts = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Post);
      cb(posts);
    },
    () => cb([])
  );
}

export function subscribeToUserPosts(userId: string, cb: (posts: Post[]) => void) {
  const q = query(collection(db, 'posts'), where('userId', '==', userId));
  return onSnapshot(
    q,
    (snap) => {
      const posts = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Post);
      posts.sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
      cb(posts);
    },
    () => cb([])
  );
}

export async function fetchPostById(postId: string): Promise<Post | null> {
  try {
    const snap = await getDoc(doc(db, 'posts', postId));
    return snap.exists() ? ({ id: snap.id, ...snap.data() } as Post) : null;
  } catch {
    return null;
  }
}

export async function createNativePost(params: {
  profile: UserProfile;
  content: string;
  imageUris?: string[];
  videoUri?: string | null;
  documentUri?: string | null;
  documentName?: string | null;
  documentMime?: string | null;
  poll?: PollData | null;
}): Promise<{ success: boolean; postId?: string; error?: string }> {
  try {
    let images: string[] = [];
    let imageUrl: string | null = null;
    let videoUrl: string | null = null;
    let documentUrl: string | null = null;

    if (params.imageUris && params.imageUris.length > 0) {
      images = await Promise.all(
        params.imageUris.slice(0, 4).map((uri) =>
          uploadMediaToCloudinary(uri, 'posts', 'image')
        )
      );
      imageUrl = images[0] || null;
    }

    if (params.videoUri) {
      videoUrl = await uploadMediaToCloudinary(params.videoUri, 'posts', 'video');
    }

    if (params.documentUri) {
      documentUrl = await uploadMediaToCloudinary(
        params.documentUri,
        'posts',
        'auto',
        undefined,
        params.documentName || 'document.pdf',
        params.documentMime || 'application/octet-stream'
      );
    }

    const postRef = await addDoc(collection(db, 'posts'), {
      userId: params.profile.uid,
      user: {
        name: params.profile.fullName || params.profile.username,
        handle: params.profile.username || '',
        avatar: params.profile.avatar || '',
        subscriptionTier: params.profile.subscriptionTier || 'free',
      },
      content: params.content.trim(),
      ...(imageUrl ? { imageUrl, images } : {}),
      ...(videoUrl ? { videoUrl } : {}),
      ...(documentUrl
        ? { documentUrl, documentName: params.documentName || 'Attachment' }
        : {}),
      ...(params.poll ? { poll: params.poll } : {}),
      createdAt: serverTimestamp(),
      likes: [],
      commentsCount: 0,
      comments: [],
    });

    // Notify @mentioned users in background (non-blocking)
    const mentionMatches = Array.from(
      new Set(
        (params.content.match(/@([a-zA-Z0-9_]+)/g) || []).map((m) =>
          m.slice(1).toLowerCase()
        )
      )
    );
    if (mentionMatches.length > 0) {
      void fetchAllUsers().then((all) => {
        all
          .filter(
            (u) =>
              u.uid !== params.profile.uid &&
              u.username &&
              mentionMatches.includes(u.username.toLowerCase())
          )
          .slice(0, 6)
          .forEach((target) => {
            void createNotification({
              userId: target.uid,
              type: 'mention',
              title: 'You were mentioned',
              message: `${params.profile.fullName} mentioned you in a post.`,
              targetId: postRef.id,
              link: `/feed?postId=${postRef.id}#post-${postRef.id}`,
              senderId: params.profile.uid,
              senderName: params.profile.fullName,
              senderAvatar: params.profile.avatar || '',
            });
            void dispatchPushNotification({
              userId: target.uid,
              title: 'New Mention',
              body: `${params.profile.fullName} mentioned you in a post.`,
              icon: params.profile.avatar || undefined,
              url: `/feed?postId=${postRef.id}#post-${postRef.id}`,
            });
          });
      });
    }

    void updateDoc(doc(db, 'users', params.profile.uid), {
      'stats.posts': increment(1),
      postsCount: increment(1),
    }).catch(() => {});
    void awardUserXP(params.profile.uid, 'create_post');

    return { success: true, postId: postRef.id };
  } catch (err) {
    return { success: false, error: (err as Error).message || 'Failed to publish post.' };
  }
}

export async function toggleLikePost(post: Post, currentUser: UserProfile) {
  const alreadyLiked = (post.likes || []).includes(currentUser.uid);
  const postRef = doc(db, 'posts', post.id);
  await updateDoc(postRef, {
    likes: alreadyLiked ? arrayRemove(currentUser.uid) : arrayUnion(currentUser.uid),
  });

  if (!alreadyLiked && post.userId !== currentUser.uid) {
    void createNotification({
      userId: post.userId,
      type: 'like',
      title: 'New Like',
      message: `${currentUser.fullName} liked your post.`,
      targetId: post.id,
      link: `/feed?postId=${post.id}#post-${post.id}`,
      senderId: currentUser.uid,
      senderName: currentUser.fullName,
      senderAvatar: currentUser.avatar || '',
    });
    void dispatchPushNotification({
      userId: post.userId,
      title: 'New Like',
      body: `${currentUser.fullName} liked your post.`,
      icon: currentUser.avatar || undefined,
      url: `/feed?postId=${post.id}#post-${post.id}`,
    });
  }
}

export async function addCommentToPost(
  post: Post,
  currentUser: UserProfile,
  text: string,
  replyToId?: string
) {
  const trimmed = text.trim();
  if (!trimmed) return { success: false };
  const comment: PostComment = {
    id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    userId: currentUser.uid,
    // Canonical Web/PWA compatible shape so names, avatars, and text show everywhere!
    user: {
      name: currentUser.fullName || currentUser.username || 'Member',
      handle: currentUser.username || '',
      avatar: currentUser.avatar || '',
      ...(currentUser.subscriptionTier ? { subscriptionTier: currentUser.subscriptionTier } : {}),
    },
    content: trimmed,
    createdAt: new Date().toISOString(),
    ...(replyToId ? { replyToId } : {}),
  };

  await updateDoc(doc(db, 'posts', post.id), {
    comments: arrayUnion(comment),
    commentsCount: increment(1),
  });
  void awardUserXP(currentUser.uid, 'community_comment');

  if (post.userId !== currentUser.uid) {
    void createNotification({
      userId: post.userId,
      type: 'comment',
      title: 'New Comment',
      message: `${currentUser.fullName} commented: "${trimmed.slice(0, 60)}"`,
      targetId: post.id,
      link: `/feed?postId=${post.id}#post-${post.id}`,
      senderId: currentUser.uid,
      senderName: currentUser.fullName,
      senderAvatar: currentUser.avatar || '',
    });
    void dispatchPushNotification({
      userId: post.userId,
      title: 'New Comment',
      body: `${currentUser.fullName}: ${trimmed.slice(0, 80)}`,
      icon: currentUser.avatar || undefined,
      url: `/feed?postId=${post.id}#post-${post.id}`,
    });
  }
  return { success: true, comment };
}

export async function voteOnPoll(postId: string, optionId: string, userId: string) {
  const ref = doc(db, 'posts', postId);
  const snap = await getDoc(ref);
  if (!snap.exists()) return;
  const data = snap.data() as Post;
  if (!data.poll) return;
  const updatedOptions = data.poll.options.map((opt) => {
    const clean = opt.votes.filter((id) => id !== userId);
    if (opt.id === optionId) clean.push(userId);
    return { ...opt, votes: clean };
  });
  const totalVotes = updatedOptions.reduce((sum, o) => sum + o.votes.length, 0);
  await updateDoc(ref, {
    'poll.options': updatedOptions,
    'poll.totalVotes': totalVotes,
  });
}

export async function deletePostById(postId: string) {
  await deleteDoc(doc(db, 'posts', postId));
}

export async function updatePostContent(postId: string, newContent: string) {
  await updateDoc(doc(db, 'posts', postId), {
    content: newContent.trim(),
    editedAt: serverTimestamp(),
  });
}

export async function updateCommentOnPost(postId: string, commentId: string, newContent: string) {
  const ref = doc(db, 'posts', postId);
  const snap = await getDoc(ref);
  if (!snap.exists()) return;
  const list = (snap.data().comments || []) as PostComment[];
  const updated = list.map((c) =>
    c.id === commentId ? { ...c, content: newContent.trim(), text: newContent.trim() } : c
  );
  await updateDoc(ref, { comments: updated });
}

export async function deleteCommentOnPost(postId: string, commentId: string) {
  const ref = doc(db, 'posts', postId);
  const snap = await getDoc(ref);
  if (!snap.exists()) return;
  const list = (snap.data().comments || []) as PostComment[];
  const next = list.filter((c) => c.id !== commentId && c.replyToId !== commentId);
  await updateDoc(ref, {
    comments: next,
    commentsCount: next.length,
  });
}

export async function trackProfileView(targetUid: string, viewerUid: string) {
  if (!targetUid || !viewerUid || targetUid === viewerUid) return;
  try {
    await updateDoc(doc(db, 'users', targetUid), { profileViews: increment(1) });
  } catch {
    // non-fatal
  }
}

export interface AdminReportItem {
  id: string;
  targetId: string;
  targetType: string;
  reporterId: string;
  reason: string;
  details?: string;
  status?: string;
  createdAt?: unknown;
}

export async function fetchAllReportsAdmin(): Promise<AdminReportItem[]> {
  try {
    const snap = await getDocs(collection(db, 'reports'));
    const items = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as AdminReportItem);
    items.sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
    return items;
  } catch {
    return [];
  }
}

export async function updateReportStatusAdmin(reportId: string, status: 'resolved' | 'dismissed') {
  await updateDoc(doc(db, 'reports', reportId), { status });
}

export async function fetchAllAdsAdmin(): Promise<Advertisement[]> {
  try {
    const snap = await getDocs(collection(db, 'advertisements'));
    const items = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Advertisement);
    items.sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
    return items;
  } catch {
    return [];
  }
}

export async function reviewAdAdmin(
  adId: string,
  status: 'approved' | 'rejected' | 'paused' | 'active',
  price?: number,
  reason?: string
) {
  const payload: Record<string, unknown> = { status };
  if (price !== undefined) payload.price = price;
  if (status === 'approved') payload.approvedAt = serverTimestamp();
  if (reason) payload.rejectionReason = reason;
  await updateDoc(doc(db, 'advertisements', adId), payload);
}

export async function toggleBanUserAdmin(uid: string, ban: boolean) {
  await updateDoc(doc(db, 'users', uid), { isBanned: ban });
}

export async function toggleSavePost(
  uid: string,
  postId: string,
  isCurrentlySaved: boolean
): Promise<boolean> {
  await updateDoc(doc(db, 'users', uid), {
    savedPosts: isCurrentlySaved ? arrayRemove(postId) : arrayUnion(postId),
  });
  return !isCurrentlySaved;
}

export async function fetchPostsByIds(postIds: string[]): Promise<Post[]> {
  if (!postIds.length) return [];
  const results = await Promise.all(
    postIds.slice(0, 30).map((pid) => fetchPostById(pid))
  );
  return (results.filter(Boolean) as Post[]).sort(
    (a, b) => toMillis(b.createdAt) - toMillis(a.createdAt)
  );
}

// -------------------- JOBS --------------------

export async function fetchJobs(): Promise<JobListing[]> {
  try {
    const q = query(collection(db, 'jobs'), orderBy('postedAt', 'desc'), limit(60));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as JobListing);
  } catch {
    const snap = await getDocs(collection(db, 'jobs')).catch(() => null);
    if (!snap) return [];
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as JobListing);
  }
}

export async function createJobListing(
  data: Omit<JobListing, 'id' | 'postedAt' | 'applicantsCount' | 'logo' | 'status'>,
  employerUid: string
) {
  const ref = doc(collection(db, 'jobs'));
  await setDoc(ref, {
    ...data,
    id: ref.id,
    companyId: employerUid,
    employerId: employerUid,
    logo: (data.company || 'J').slice(0, 2).toUpperCase(),
    applicantsCount: 0,
    status: 'open',
    postedAt: serverTimestamp(),
  });
  return { success: true, id: ref.id };
}

export async function updateJobStatus(jobId: string, status: 'open' | 'filled') {
  await updateDoc(doc(db, 'jobs', jobId), { status });
}

export async function deleteJobListing(jobId: string) {
  await deleteDoc(doc(db, 'jobs', jobId));
}

export async function fetchUserApplications(uid: string): Promise<JobApplication[]> {
  try {
    const q = query(collection(db, 'job_applications'), where('applicantId', '==', uid));
    const snap = await getDocs(q);
    const apps = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as JobApplication);
    apps.sort((a, b) => toMillis(b.appliedAt) - toMillis(a.appliedAt));
    return apps;
  } catch {
    return [];
  }
}

export async function fetchApplicationsForJob(jobId: string): Promise<JobApplication[]> {
  try {
    const q = query(collection(db, 'job_applications'), where('jobId', '==', jobId));
    const snap = await getDocs(q);
    const apps = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as JobApplication);
    apps.sort((a, b) => toMillis(b.appliedAt) - toMillis(a.appliedAt));
    return apps;
  } catch {
    return [];
  }
}

export async function updateApplicationStatus(appId: string, status: string) {
  await updateDoc(doc(db, 'job_applications', appId), { status });
}

// -------------------- SPONSORED ADVERTISEMENTS --------------------

export function subscribeToCompanyAds(
  companyId: string,
  cb: (ads: Advertisement[]) => void
) {
  const q = query(collection(db, 'advertisements'), where('companyId', '==', companyId));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Advertisement);
      list.sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
      cb(list);
    },
    () => cb([])
  );
}

export async function createNativeAdvertisement(params: {
  companyId: string;
  companyName: string;
  companyLogo?: string;
  companyEmail?: string;
  title: string;
  content: string;
  mediaUri?: string | null;
  ctaText: string;
  targetUrl: string;
  price: number;
  durationDays: number;
}) {
  let mediaUrl: string | undefined;
  if (params.mediaUri) {
    mediaUrl = await uploadMediaToCloudinary(params.mediaUri, 'ads_media', 'image');
  }
  const ref = await addDoc(collection(db, 'advertisements'), {
    companyId: params.companyId,
    companyName: params.companyName,
    companyLogo: params.companyLogo || '',
    companyEmail: params.companyEmail || '',
    title: params.title.trim(),
    content: params.content.trim(),
    ...(mediaUrl ? { mediaUrl, mediaType: 'image' } : {}),
    ctaText: params.ctaText,
    targetUrl: params.targetUrl.trim(),
    price: params.price,
    currency: 'NGN',
    durationDays: params.durationDays,
    status: 'pending',
    viewsCount: 0,
    clicksCount: 0,
    createdAt: serverTimestamp(),
  });
  return { success: true, id: ref.id };
}

export async function updateAdCampaignStatus(adId: string, status: 'active' | 'paused') {
  await updateDoc(doc(db, 'advertisements', adId), { status });
}

export async function deleteAdCampaign(adId: string) {
  await deleteDoc(doc(db, 'advertisements', adId));
}

export function subscribeToActiveAds(cb: (ads: Advertisement[]) => void) {
  const q = query(collection(db, 'advertisements'), where('status', '==', 'active'));
  return onSnapshot(
    q,
    (snap) => {
      const now = Date.now();
      const list = snap.docs
        .map((d) => ({ id: d.id, ...d.data() }) as Advertisement & { expiresAt?: unknown })
        .filter((ad) => !ad.expiresAt || toMillis(ad.expiresAt) > now);
      cb(list);
    },
    () => cb([])
  );
}

export async function trackAdImpression(adId: string) {
  await updateDoc(doc(db, 'advertisements', adId), { viewsCount: increment(1) }).catch(() => {});
}

export async function trackAdClick(adId: string) {
  await updateDoc(doc(db, 'advertisements', adId), { clicksCount: increment(1) }).catch(() => {});
}

export async function fetchInterestedUsers(
  currentUid: string,
  blockedIds: string[] = []
): Promise<UserProfile[]> {
  try {
    const [likesSnap, matches] = await Promise.all([
      getDocs(
        query(
          collection(db, 'dating_interactions'),
          where('toUserId', '==', currentUid),
          where('action', '==', 'like')
        )
      ),
      fetchDatingMatches(currentUid),
    ]);
    const exclude = new Set<string>([currentUid, ...blockedIds, ...matches.map((m) => m.uid)]);
    const likerIds = new Set<string>();
    likesSnap.forEach((d) => {
      const from = d.data().fromUserId;
      if (typeof from === 'string' && !exclude.has(from)) likerIds.add(from);
    });
    const profiles = await Promise.all(Array.from(likerIds).map((uid) => fetchUserById(uid)));
    return profiles.filter((p): p is UserProfile => Boolean(p && !p.isBanned));
  } catch {
    return [];
  }
}

export async function setChatTypingStatus(chatId: string, uid: string, isTyping: boolean) {
  await updateDoc(doc(db, 'chats', chatId), { [`typingStatus.${uid}`]: isTyping }).catch(() => {});
}

export async function toggleMessageReaction(
  chatId: string,
  messageId: string,
  uid: string,
  emoji: string,
  alreadyReacted: boolean
) {
  await updateDoc(doc(db, `chats/${chatId}/messages`, messageId), {
    [`reactions.${emoji}`]: alreadyReacted ? arrayRemove(uid) : arrayUnion(uid),
  }).catch(() => {});
}

export async function forwardChatMessage(
  targetChatId: string,
  sender: UserProfile,
  msg: ChatMessage,
  recipientId?: string
) {
  const cleanText = msg.text ? `↩️ Forwarded: ${msg.text}` : '↩️ Forwarded media';
  await addDoc(collection(db, `chats/${targetChatId}/messages`), {
    chatId: targetChatId,
    senderId: sender.uid,
    text: cleanText,
    type: msg.mediaUrl ? msg.type || 'image' : 'text',
    ...(msg.mediaUrl ? { mediaUrl: msg.mediaUrl } : {}),
    ...(msg.documentName ? { documentName: msg.documentName } : {}),
    createdAt: serverTimestamp(),
    status: 'sent',
  });
  await updateDoc(doc(db, 'chats', targetChatId), {
    lastMessage: cleanText.slice(0, 80),
    lastMessageTime: serverTimestamp(),
    ...(recipientId ? { [`unreadCount.${recipientId}`]: increment(1) } : {}),
  }).catch(() => {});
}

export async function joinCommunity(communityId: string, uid: string) {
  await updateDoc(doc(db, 'communities', communityId), {
    members: arrayUnion(uid),
    membersCount: increment(1),
  }).catch(() => {});
  void awardUserXP(uid, 'join_community');
}

export async function leaveCommunity(communityId: string, uid: string) {
  await updateDoc(doc(db, 'communities', communityId), {
    members: arrayRemove(uid),
    membersCount: increment(-1),
  }).catch(() => {});
}

export async function updateUserSubscriptionAdmin(
  uid: string,
  tier: 'free' | 'pro' | 'elite'
) {
  const status = tier === 'free' ? 'inactive' : 'active';
  await updateDoc(doc(db, 'users', uid), {
    subscriptionTier: tier,
    subscriptionStatus: status,
  });
}

export async function applyForJobListing(
  job: JobListing,
  applicant: UserProfile,
  coverLetter: string
) {
  const ref = doc(collection(db, 'job_applications'));
  await setDoc(ref, {
    id: ref.id,
    jobId: job.id,
    jobTitle: job.title,
    company: job.company,
    logo: job.logo || 'J',
    employerId: job.companyId || '',
    applicantId: applicant.uid,
    applicantName: applicant.fullName || applicant.username,
    applicantAvatar: applicant.avatar || '',
    applicantTitle: applicant.headline || '',
    coverLetter: coverLetter.trim(),
    status: 'pending',
    appliedAt: serverTimestamp(),
  });
  await updateDoc(doc(db, 'jobs', job.id), { applicantsCount: increment(1) }).catch(() => {});
  return { success: true };
}

export function computeJobMatchScore(job: JobListing, skills?: string[]): number {
  if (!skills || skills.length === 0) return 72;
  const hay = `${job.title} ${job.description}`.toLowerCase();
  const hits = skills.filter((s) => s.trim() && hay.includes(s.trim().toLowerCase())).length;
  return Math.min(98, 65 + hits * 11);
}

// -------------------- DATING --------------------

export async function fetchDatingProspects(currentUid: string, blockedIds: string[]): Promise<UserProfile[]> {
  const [users, interSnap] = await Promise.all([
    fetchAllUsers(),
    getDocs(query(collection(db, 'dating_interactions'), where('fromUserId', '==', currentUid))).catch(() => null),
  ]);
  const swiped = new Set<string>([currentUid, ...blockedIds]);
  interSnap?.forEach((d) => {
    const data = d.data();
    if (data.toUserId) swiped.add(data.toUserId);
  });

  return users.filter(
    (u) =>
      !swiped.has(u.uid) &&
      u.datingActive === true &&
      !u.isBanned &&
      ((u.datingPhotos && u.datingPhotos.length > 0) || Boolean(u.avatar))
  );
}

export async function recordDatingSwipe(
  currentUser: UserProfile,
  targetUser: UserProfile,
  action: 'like' | 'pass'
): Promise<{ isMatch: boolean }> {
  await addDoc(collection(db, 'dating_interactions'), {
    fromUserId: currentUser.uid,
    toUserId: targetUser.uid,
    action,
    createdAt: serverTimestamp(),
  });

  if (action !== 'like') return { isMatch: false };

  const reverseSnap = await getDocs(
    query(
      collection(db, 'dating_interactions'),
      where('fromUserId', '==', targetUser.uid),
      where('toUserId', '==', currentUser.uid),
      where('action', '==', 'like')
    )
  ).catch(() => null);

  if (reverseSnap && !reverseSnap.empty) {
    const matchId = [currentUser.uid, targetUser.uid].sort().join('_');
    await setDoc(doc(db, 'matches', matchId), {
      user1Id: currentUser.uid,
      user2Id: targetUser.uid,
      createdAt: serverTimestamp(),
    });
    void getOrCreateChat(currentUser.uid, targetUser.uid);
    void createNotification({
      userId: targetUser.uid,
      type: 'match',
      title: "It's a Match! 💖",
      message: `You and ${currentUser.fullName} liked each other!`,
      link: '/dating?tab=matches',
      senderId: currentUser.uid,
      senderName: currentUser.fullName,
      senderAvatar: currentUser.avatar || '',
    });
    void dispatchPushNotification({
      userId: targetUser.uid,
      title: "It's a Match! 💖",
      body: `You and ${currentUser.fullName} matched on Rhockstar Dating!`,
      url: '/dating?tab=matches',
    });
    return { isMatch: true };
  }

  void createNotification({
    userId: targetUser.uid,
    type: 'like',
    title: 'Someone liked you! ✨',
    message: `${currentUser.fullName} liked your dating profile.`,
    link: '/dating?tab=interested',
    senderId: currentUser.uid,
    senderName: currentUser.fullName,
    senderAvatar: currentUser.avatar || '',
  });
  return { isMatch: false };
}

export async function fetchDatingMatches(currentUid: string): Promise<UserProfile[]> {
  const [snap1, snap2] = await Promise.all([
    getDocs(query(collection(db, 'matches'), where('user1Id', '==', currentUid))).catch(() => null),
    getDocs(query(collection(db, 'matches'), where('user2Id', '==', currentUid))).catch(() => null),
  ]);
  const partnerIds = new Set<string>();
  snap1?.forEach((d) => {
    const data = d.data();
    if (data.user2Id && data.user2Id !== currentUid) partnerIds.add(data.user2Id);
  });
  snap2?.forEach((d) => {
    const data = d.data();
    if (data.user1Id && data.user1Id !== currentUid) partnerIds.add(data.user1Id);
  });
  const profiles = await Promise.all(Array.from(partnerIds).map((uid) => fetchUserById(uid)));
  return profiles.filter(Boolean) as UserProfile[];
}

// -------------------- MESSAGES & COMMUNITIES --------------------

export async function getOrCreateChat(uid1: string, uid2: string): Promise<ChatThread> {
  const id = [uid1, uid2].sort().join('_');
  const ref = doc(db, 'chats', id);
  const snap = await getDoc(ref);
  if (snap.exists()) {
    return { id: snap.id, ...snap.data() } as ChatThread;
  }
  const chatData = {
    participants: [uid1, uid2],
    lastMessage: '',
    lastMessageTime: serverTimestamp(),
    unreadCount: { [uid1]: 0, [uid2]: 0 },
  };
  await setDoc(ref, chatData);
  return { id, ...chatData };
}

export function subscribeToUserChats(uid: string, cb: (chats: ChatThread[]) => void) {
  const q = query(collection(db, 'chats'), where('participants', 'array-contains', uid));
  return onSnapshot(q, (snap) => {
    const chats = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as ChatThread);
    chats.sort((a, b) => toMillis(b.lastMessageTime) - toMillis(a.lastMessageTime));
    cb(chats);
  });
}

export function subscribeToChatMessages(chatId: string, cb: (msgs: ChatMessage[]) => void) {
  const q = query(collection(db, `chats/${chatId}/messages`), orderBy('createdAt', 'asc'));
  return onSnapshot(q, (snap) => {
    cb(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as ChatMessage));
  });
}

export async function sendChatMessage(params: {
  chatId: string;
  sender: UserProfile;
  recipientId?: string;
  text: string;
  imageUri?: string;
  audioUri?: string;
  documentUri?: string;
  documentName?: string;
  documentMime?: string;
  replyToId?: string;
  replyToText?: string;
}) {
  let mediaUrl: string | undefined;
  let type: 'text' | 'image' | 'audio' | 'document' = 'text';
  if (params.imageUri) {
    mediaUrl = await uploadMediaToCloudinary(params.imageUri, 'messages', 'image', params.chatId);
    type = 'image';
  } else if (params.audioUri) {
    mediaUrl = await uploadMediaToCloudinary(
      params.audioUri,
      'messages',
      'auto',
      params.chatId,
      `voice_${Date.now()}.m4a`,
      'audio/mp4'
    );
    type = 'audio';
  } else if (params.documentUri) {
    mediaUrl = await uploadMediaToCloudinary(
      params.documentUri,
      'messages',
      'auto',
      params.chatId,
      params.documentName,
      params.documentMime
    );
    type = 'document';
  }
  const cleanText = params.text.trim();
  await addDoc(collection(db, `chats/${params.chatId}/messages`), {
    chatId: params.chatId,
    senderId: params.sender.uid,
    text: cleanText,
    type,
    ...(mediaUrl ? { mediaUrl } : {}),
    ...(params.documentName ? { documentName: params.documentName } : {}),
    ...(params.replyToId ? { replyToId: params.replyToId } : {}),
    ...(params.replyToText ? { replyToText: params.replyToText } : {}),
    createdAt: serverTimestamp(),
    status: 'sent',
  });

  const preview =
    type === 'image'
      ? '📷 Photo'
      : type === 'audio'
        ? '🎤 Voice note'
        : type === 'document'
          ? `📎 ${params.documentName || 'Document'}`
          : cleanText.slice(0, 80);

  await updateDoc(doc(db, 'chats', params.chatId), {
    lastMessage: preview,
    lastMessageTime: serverTimestamp(),
    deletedFor: arrayRemove(params.sender.uid, ...(params.recipientId ? [params.recipientId] : [])),
    ...(params.recipientId ? { [`unreadCount.${params.recipientId}`]: increment(1) } : {}),
  }).catch(() => {});
  void awardUserXP(params.sender.uid, 'send_message');

  if (params.recipientId && params.recipientId !== params.sender.uid) {
    void createNotification({
      userId: params.recipientId,
      type: 'message',
      title: params.sender.fullName || 'New Message',
      message: preview,
      targetId: params.chatId,
      link: `/messages?chatId=${params.chatId}`,
      senderId: params.sender.uid,
      senderName: params.sender.fullName,
      senderAvatar: params.sender.avatar || '',
    });
    void dispatchPushNotification({
      userId: params.recipientId,
      title: params.sender.fullName || 'New Message',
      body: preview,
      icon: params.sender.avatar || undefined,
      url: `/messages?chatId=${params.chatId}`,
    });
  }
}

export async function toggleArchiveChat(chatId: string, uid: string, archive: boolean) {
  await updateDoc(doc(db, 'chats', chatId), {
    archivedFor: archive ? arrayUnion(uid) : arrayRemove(uid),
  });
}

export async function deleteChatForUser(chatId: string, uid: string) {
  await updateDoc(doc(db, 'chats', chatId), {
    deletedFor: arrayUnion(uid),
    [`unreadCount.${uid}`]: 0,
  });
}

export async function markChatMessagesRead(chatId: string, currentUid: string, msgs: ChatMessage[]) {
  const unreadIncoming = msgs.filter((m) => m.senderId !== currentUid && m.status !== 'read');
  if (unreadIncoming.length > 0) {
    await Promise.all(
      unreadIncoming.slice(-25).map((m) =>
        updateDoc(doc(db, `chats/${chatId}/messages`, m.id), { status: 'read' }).catch(() => {})
      )
    );
  }
  await updateDoc(doc(db, 'chats', chatId), { [`unreadCount.${currentUid}`]: 0 }).catch(() => {});
}

export async function editChatMessage(chatId: string, messageId: string, newText: string) {
  await updateDoc(doc(db, `chats/${chatId}/messages`, messageId), {
    text: newText.trim(),
    isEdited: true,
  });
}

export async function deleteChatMessageForMe(chatId: string, messageId: string, uid: string) {
  await updateDoc(doc(db, `chats/${chatId}/messages`, messageId), {
    deletedForMe: arrayUnion(uid),
  });
}

export async function deleteChatMessageForEveryone(chatId: string, messageId: string) {
  await updateDoc(doc(db, `chats/${chatId}/messages`, messageId), {
    text: 'This message was deleted',
    mediaUrl: '',
    isDeleted: true,
  });
}

export async function createCommunity(params: {
  name: string;
  description: string;
  category: string;
  creatorUid: string;
}): Promise<Community> {
  const ref = doc(collection(db, 'communities'));
  const data = {
    name: params.name.trim(),
    description: params.description.trim(),
    category: params.category.trim() || 'General',
    members: [params.creatorUid],
    membersCount: 1,
    createdBy: params.creatorUid,
    lastMessage: 'Community created — say hello!',
    lastMessageTime: serverTimestamp(),
  };
  await setDoc(ref, data);
  return { id: ref.id, ...data };
}

export async function fetchLeaderboardUsers(): Promise<UserProfile[]> {
  try {
    const q = query(collection(db, 'users'), orderBy('stardomXP', 'desc'), limit(25));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ uid: d.id, ...d.data() }) as UserProfile);
  } catch {
    const all = await fetchAllUsers();
    return all
      .filter((u) => !u.isBanned)
      .sort((a, b) => Number(b.stardomXP || 0) - Number(a.stardomXP || 0))
      .slice(0, 25);
  }
}

export async function fetchReferredUsers(uid: string, username?: string): Promise<UserProfile[]> {
  try {
    const [byUid, byCode] = await Promise.all([
      getDocs(query(collection(db, 'users'), where('referredBy', '==', uid))).catch(() => null),
      username
        ? getDocs(query(collection(db, 'users'), where('referralCodeUsed', '==', username.toLowerCase()))).catch(() => null)
        : Promise.resolve(null),
    ]);
    const map = new Map<string, UserProfile>();
    byUid?.forEach((d) => map.set(d.id, { uid: d.id, ...d.data() } as UserProfile));
    byCode?.forEach((d) => map.set(d.id, { uid: d.id, ...d.data() } as UserProfile));
    return Array.from(map.values());
  } catch {
    return [];
  }
}

export async function fetchCompanies(): Promise<UserProfile[]> {
  const all = await fetchAllUsers();
  return all.filter((u) => u.accountType === 'employer' && !u.isBanned);
}

export async function fetchCommunities(): Promise<Community[]> {
  try {
    const snap = await getDocs(collection(db, 'communities'));
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Community);
  } catch {
    return [];
  }
}

export function subscribeToCommunityMessages(communityId: string, cb: (msgs: ChatMessage[]) => void) {
  const q = query(collection(db, `communities/${communityId}/messages`), orderBy('createdAt', 'asc'));
  return onSnapshot(q, (snap) => {
    cb(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as ChatMessage));
  });
}

export async function sendCommunityMessage(
  communityId: string,
  sender: UserProfile,
  text: string,
  media?: { imageUri?: string; audioUri?: string; documentUri?: string; documentName?: string; documentMime?: string }
) {
  let mediaUrl: string | undefined;
  let type: 'text' | 'image' | 'audio' | 'document' = 'text';
  if (media?.imageUri) {
    mediaUrl = await uploadMediaToCloudinary(media.imageUri, 'messages', 'image');
    type = 'image';
  } else if (media?.audioUri) {
    mediaUrl = await uploadMediaToCloudinary(media.audioUri, 'messages', 'auto', undefined, `voice_${Date.now()}.m4a`, 'audio/mp4');
    type = 'audio';
  } else if (media?.documentUri) {
    mediaUrl = await uploadMediaToCloudinary(media.documentUri, 'messages', 'auto', undefined, media.documentName, media.documentMime);
    type = 'document';
  }
  const cleanText = text.trim();
  if (!cleanText && !mediaUrl) return;
  await addDoc(collection(db, `communities/${communityId}/messages`), {
    communityId,
    senderId: sender.uid,
    senderName: sender.fullName || sender.username,
    senderAvatar: sender.avatar || '',
    text: cleanText,
    type,
    ...(mediaUrl ? { mediaUrl } : {}),
    ...(media?.documentName ? { documentName: media.documentName } : {}),
    createdAt: serverTimestamp(),
  });
  const preview =
    type === 'image' ? '📷 Photo' : type === 'audio' ? '🎤 Voice note' : type === 'document' ? `📎 ${media?.documentName || 'Document'}` : cleanText.slice(0, 60);
  await updateDoc(doc(db, 'communities', communityId), {
    lastMessage: `${sender.fullName?.split(' ')[0] || 'Member'}: ${preview}`,
    lastMessageTime: serverTimestamp(),
  }).catch(() => {});
  void awardUserXP(sender.uid, 'send_message');
}

// -------------------- FOLLOWS & SAFETY --------------------

export async function toggleFollow(follower: UserProfile, targetUid: string, isCurrentlyFollowing: boolean) {
  const followId = `${follower.uid}_${targetUid}`;
  const ref = doc(db, 'follows', followId);
  if (isCurrentlyFollowing) {
    await deleteDoc(ref);
    void updateDoc(doc(db, 'users', targetUid), {
      followersCount: increment(-1),
      'stats.followers': increment(-1),
    }).catch(() => {});
    void updateDoc(doc(db, 'users', follower.uid), {
      followingCount: increment(-1),
      'stats.following': increment(-1),
    }).catch(() => {});
    return false;
  }
  await setDoc(ref, {
    followerId: follower.uid,
    followingId: targetUid,
    createdAt: serverTimestamp(),
  });
  void updateDoc(doc(db, 'users', targetUid), {
    followersCount: increment(1),
    'stats.followers': increment(1),
  }).catch(() => {});
  void updateDoc(doc(db, 'users', follower.uid), {
    followingCount: increment(1),
    'stats.following': increment(1),
  }).catch(() => {});
  void createNotification({
    userId: targetUid,
    type: 'follow',
    title: 'New Follower',
    message: `${follower.fullName} started following you.`,
    link: `/profile?uid=${follower.uid}`,
    senderId: follower.uid,
    senderName: follower.fullName,
    senderAvatar: follower.avatar || '',
  });
  void dispatchPushNotification({
    userId: targetUid,
    title: 'New Follower',
    body: `${follower.fullName} started following you.`,
    icon: follower.avatar || undefined,
    url: `/profile?uid=${follower.uid}`,
  });
  return true;
}

export async function checkIsFollowing(followerUid: string, targetUid: string): Promise<boolean> {
  const snap = await getDoc(doc(db, 'follows', `${followerUid}_${targetUid}`)).catch(() => null);
  return Boolean(snap?.exists());
}

export async function submitSafetyReport(params: {
  targetId: string;
  targetType: 'post' | 'user' | 'message' | 'dating_profile';
  reporterId: string;
  reason: string;
  details?: string;
}) {
  const key = `${params.targetType}_${params.targetId}_${params.reporterId}`.replace(/[^a-zA-Z0-9_-]/g, '_');
  await setDoc(
    doc(db, 'reports', key),
    {
      targetId: params.targetId,
      targetType: params.targetType,
      reporterId: params.reporterId,
      reason: params.reason,
      ...(params.details?.trim() ? { details: params.details.trim().slice(0, 1000) } : {}),
      status: 'pending',
      createdAt: serverTimestamp(),
    },
    { merge: true }
  );
}

export async function blockUser(currentUid: string, targetUid: string) {
  await updateDoc(doc(db, 'users', currentUid), {
    blockedUsers: arrayUnion(targetUid),
  });
}

export async function unblockUser(currentUid: string, targetUid: string) {
  await updateDoc(doc(db, 'users', currentUid), {
    blockedUsers: arrayRemove(targetUid),
  });
}

// -------------------- CONNECTIONS / NETWORK --------------------

export interface ConnectionRecord {
  id: string;
  fromUserId: string;
  toUserId: string;
  status: 'pending' | 'accepted' | 'rejected';
  createdAt?: unknown;
}

export async function fetchUserConnections(uid: string): Promise<ConnectionRecord[]> {
  try {
    const [fromSnap, toSnap] = await Promise.all([
      getDocs(query(collection(db, 'connections'), where('fromUserId', '==', uid))),
      getDocs(query(collection(db, 'connections'), where('toUserId', '==', uid))),
    ]);
    const map = new Map<string, ConnectionRecord>();
    fromSnap.forEach((d) => map.set(d.id, { id: d.id, ...d.data() } as ConnectionRecord));
    toSnap.forEach((d) => map.set(d.id, { id: d.id, ...d.data() } as ConnectionRecord));
    return Array.from(map.values());
  } catch {
    return [];
  }
}

export async function sendConnectionRequest(sender: UserProfile, toUserId: string) {
  const existing = await fetchUserConnections(sender.uid);
  const found = existing.find(
    (c) =>
      (c.fromUserId === sender.uid && c.toUserId === toUserId) ||
      (c.fromUserId === toUserId && c.toUserId === sender.uid)
  );
  if (found) return { success: false, error: 'Connection request already exists.' };
  await addDoc(collection(db, 'connections'), {
    fromUserId: sender.uid,
    toUserId,
    status: 'pending',
    createdAt: serverTimestamp(),
  });
  void createNotification({
    userId: toUserId,
    type: 'connection',
    title: 'New Connection Request',
    message: `${sender.fullName} sent you a connection request.`,
    link: `/network?tab=invitations&highlight=${encodeURIComponent(sender.uid)}`,
    targetId: sender.uid,
    senderId: sender.uid,
    senderName: sender.fullName,
    senderAvatar: sender.avatar || '',
  });
  void dispatchPushNotification({
    userId: toUserId,
    title: 'New Connection Request',
    body: `${sender.fullName} wants to connect with you.`,
    icon: sender.avatar || undefined,
    url: `/network?tab=invitations&highlight=${encodeURIComponent(sender.uid)}`,
  });
  return { success: true };
}

export async function acceptConnectionRequest(
  connId: string,
  accepter: UserProfile,
  fromUserId: string
) {
  await updateDoc(doc(db, 'connections', connId), { status: 'accepted' });
  void updateDoc(doc(db, 'users', accepter.uid), {
    connectionsCount: increment(1),
    connections: increment(1),
    'stats.connections': increment(1),
  }).catch(() => {});
  void updateDoc(doc(db, 'users', fromUserId), {
    connectionsCount: increment(1),
    connections: increment(1),
    'stats.connections': increment(1),
  }).catch(() => {});
  void createNotification({
    userId: fromUserId,
    type: 'connection',
    title: 'Connection Accepted!',
    message: `${accepter.fullName} accepted your connection request.`,
    link: `/profile?uid=${accepter.uid}`,
    senderId: accepter.uid,
    senderName: accepter.fullName,
    senderAvatar: accepter.avatar || '',
  });
  void dispatchPushNotification({
    userId: fromUserId,
    title: 'Connection Accepted!',
    body: `${accepter.fullName} accepted your connection request.`,
    icon: accepter.avatar || undefined,
    url: `/profile?uid=${accepter.uid}`,
  });
}

export async function declineConnectionRequest(connId: string) {
  await deleteDoc(doc(db, 'connections', connId));
}
