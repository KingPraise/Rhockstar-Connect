import { sendPushNotification } from './pushNotifications';
import { db } from '../firebase';
import { 
  collection, 
  addDoc, 
  updateDoc, 
  doc, 
  serverTimestamp, 
  query, 
  orderBy, 
  onSnapshot,
  arrayUnion,
  arrayRemove,
  getDoc,
  deleteDoc,
  getDocs,
  limit,
  where
} from 'firebase/firestore';
import { uploadMediaToCloudinary } from './cloudinary';
import { UserProfile } from '../../store/useAuthStore';
import { sanitizeText } from '../sanitizer';
import { checkContentSafety, logFlaggedContent } from './moderation';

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
  videoUrl?: string; // Support for Video uploads
  documentUrl?: string; // Support for PDFs/Docs
  documentName?: string;
  poll?: PollData;
  createdAt: unknown;
  likes: string[];
  commentsCount: number;
  comments?: Comment[];
}

export interface FeedSnapshotMeta {
  fromCache: boolean;
  hasPendingWrites: boolean;
}

const compressImage = (file: File, maxWidth: number = 1200, quality: number = 0.75): Promise<string> => {
  return new Promise((resolve) => {
    if (typeof window === 'undefined') {
      resolve("");
      return;
    }
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = document.createElement("img");
      img.onload = () => {
        const canvas = document.createElement("canvas");
        let width = img.width;
        let height = img.height;

        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }

        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(event.target?.result as string);
          return;
        }

        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.onerror = () => resolve((event.target?.result as string) || "");
      img.src = (event.target?.result as string) || "";
    };
    reader.onerror = () => resolve("");
    reader.readAsDataURL(file);
  });
};

const uploadMediaFile = async (mediaFile: File, userUid: string): Promise<{ url: string, isDocument: boolean, isVideo: boolean }> => {
  const isVideo = mediaFile.type.startsWith('video/') || mediaFile.name.endsWith('.mp4') || mediaFile.name.endsWith('.mov') || mediaFile.name.endsWith('.webm');
  const isDocument = !isVideo && (mediaFile.type.includes('pdf') || mediaFile.type.includes('document') || mediaFile.name.endsWith('.pdf') || mediaFile.name.endsWith('.doc') || mediaFile.name.endsWith('.docx'));
  let fallbackData = "";

  if (!isDocument && !isVideo) {
    fallbackData = await compressImage(mediaFile);
  }

  try {
    const uploadPromise = (async () => {
      return await uploadMediaToCloudinary(mediaFile, 'posts', isVideo ? 'video' : 'image');
    })();

    const timeoutMs = isVideo ? 180000 : 45000;
    const timeoutPromise = new Promise<string>((_, reject) => 
      setTimeout(() => reject(new Error("Storage upload timed out")), timeoutMs)
    );

    const url = await Promise.race([uploadPromise, timeoutPromise]);
    return { url, isDocument, isVideo };
  } catch (err) {
    console.warn("Storage upload failed or timed out. Falling back if image:", err);
    if (!isDocument && !isVideo && fallbackData) {
      return { url: fallbackData, isDocument: false, isVideo: false };
    }
    throw new Error("Failed to upload media");
  }
};

// Create a new post
export const createPost = async (
  user: UserProfile, 
  content: string, 
  mediaFile?: File | null,
  pollData?: PollData | null,
  mediaFiles?: File[]
) => {
  try {
    // 1. Two-Tier Automated Content Safety Screening
    const modResult = checkContentSafety(content);
    if (!modResult.isSafe && modResult.severity === 'severe') {
      await logFlaggedContent({
        authorId: user.uid,
        authorName: user.fullName || user.username,
        contentType: 'post',
        contentSnippet: content,
        severity: 'severe',
        reason: modResult.flaggedReason || 'Severe safety violation',
      });
      return {
        success: false,
        error: `Safety Policy Violation: ${modResult.flaggedReason || 'Prohibited content detected.'}`,
      };
    }

    let imageUrl: string | null = null;
    let images: string[] = [];
    let videoUrl: string | null = null;
    let documentUrl: string | null = null;
    let documentName: string | null = null;

    if (mediaFiles && mediaFiles.length > 0) {
      const uploadedImages = await Promise.all(
        mediaFiles.slice(0, 4).map((f) => uploadMediaFile(f, user.uid))
      );
      images = uploadedImages.map((res) => res.url).filter(Boolean);
      if (images.length > 0) {
        imageUrl = images[0];
      }
    } else if (mediaFile) {
      const result = await uploadMediaFile(mediaFile, user.uid);
      if (result.isVideo) {
        videoUrl = result.url;
      } else if (result.isDocument) {
        documentUrl = result.url;
        documentName = mediaFile.name;
      } else {
        imageUrl = result.url;
        images = [result.url];
      }
    }

    // Add post to Firestore
    const postData = {
      userId: user.uid,
      user: {
        name: user.fullName,
        handle: user.username,
        avatar: user.avatar || user.fullName.substring(0, 2).toUpperCase(),
        ...(user.subscriptionTier && { subscriptionTier: user.subscriptionTier })
      },
      content: sanitizeText(content, 60000),
      ...(imageUrl && { imageUrl }),
      ...(images.length > 0 && { images }),
      ...(videoUrl && { videoUrl }),
      ...(documentUrl && { documentUrl, documentName }),
      ...(pollData && { poll: pollData }),
      ...(modResult.severity === 'ambiguous' && { isFlaggedForReview: true }),
      createdAt: serverTimestamp(),
      likes: [],
      commentsCount: 0
    };

    const docRef = await addDoc(collection(db, 'posts'), postData);

    // Trigger real-time notifications for user mentions in post
    (async () => {
      try {
        const mentionMatches = content.match(/@([a-zA-Z0-9_]+)/g);
        if (mentionMatches && mentionMatches.length > 0) {
          const { getAllUsers } = await import('./users');
          const { createNotification } = await import('./notifications');
          const usersRes = await getAllUsers();
          if (usersRes.success && usersRes.users) {
            const handles = new Set(mentionMatches.map(m => m.substring(1).toLowerCase()));
            for (const targetUser of usersRes.users) {
              if (
                targetUser.uid !== user.uid &&
                targetUser.username &&
                handles.has(targetUser.username.toLowerCase())
              ) {
                const title = "New Mention";
                const messageBody = `${user.fullName} mentioned you in a post.`;
                const mentionUrl = `/feed?postId=${docRef.id}#post-${docRef.id}`;

                await createNotification({
                  userId: targetUser.uid,
                  type: "mention" as any,
                  title,
                  message: messageBody,
                  link: mentionUrl,
                  targetId: docRef.id,
                  senderId: user.uid,
                  senderName: user.fullName,
                  senderAvatar: user.avatar || user.fullName.substring(0, 2).toUpperCase()
                });

                void sendPushNotification({
                  userId: targetUser.uid,
                  title,
                  body: messageBody,
                  url: mentionUrl
                });
              }
            }
          }
        }
      } catch (err) {
        console.warn("Background post mention notification error:", err);
      }
    })();

    // 2. If ambiguous (e.g. external Telegram/WhatsApp link), publish but queue in SuperAdmin flagged_content
    if (modResult.severity === 'ambiguous') {
      await logFlaggedContent({
        authorId: user.uid,
        authorName: user.fullName || user.username,
        contentType: 'post',
        targetId: docRef.id,
        contentSnippet: content,
        severity: 'ambiguous',
        reason: modResult.flaggedReason || 'Ambiguous external link solicitation',
      });
    }

    return { success: true, postId: docRef.id };
  } catch (error: any) {
    console.error("Error creating post:", error);
    return { success: false, error: error.message || "Failed to create post" };
  }
};

// Vote on a poll option
export const votePoll = async (postId: string, optionId: string, userId: string) => {
  try {
    const postRef = doc(db, 'posts', postId);
    const postDoc = await getDoc(postRef);
    if (!postDoc.exists()) return { success: false, error: "Post not found" };

    const postData = postDoc.data() as Post;
    if (!postData.poll) return { success: false, error: "Poll not found on this post" };

    const updatedOptions = postData.poll.options.map(opt => {
      // Remove user from all options first (single choice)
      const newVotes = opt.votes.filter(id => id !== userId);
      if (opt.id === optionId) {
        newVotes.push(userId);
      }
      return { ...opt, votes: newVotes };
    });

    const totalVotes = updatedOptions.reduce((acc, opt) => acc + opt.votes.length, 0);

    await updateDoc(postRef, {
      "poll.options": updatedOptions,
      "poll.totalVotes": totalVotes
    });

    return { success: true };
  } catch (error: any) {
    console.error("Error voting on poll:", error);
    return { success: false, error: error.message || "Failed to submit vote" };
  }
};

// Update a post
export const updatePost = async (postId: string, newContent: string) => {
  try {
    const postRef = doc(db, 'posts', postId);
    await updateDoc(postRef, { content: newContent });
    return { success: true };
  } catch (error: unknown) {
    console.error("Error updating post:", error);
    return { success: false, error: (error as Error).message };
  }
};

// Subscribe to real-time feed updates
export const subscribeToFeed = (
  limitCount: number,
  callback: (posts: Post[], meta?: FeedSnapshotMeta) => void
) => {
  const q = query(
    collection(db, "posts"),
    orderBy("createdAt", "desc"),
    limit(limitCount)
  );

  return onSnapshot(
    q,
    { includeMetadataChanges: true },
    (querySnapshot) => {
      const posts: Post[] = [];

      querySnapshot.forEach((document) => {
        posts.push({
          id: document.id,
          ...document.data(),
        } as Post);
      });

      callback(posts, {
        fromCache: querySnapshot.metadata.fromCache,
        hasPendingWrites: querySnapshot.metadata.hasPendingWrites,
      });
    },
    (error) => {
      console.error("Feed subscription error:", error);
    }
  );
};

// Subscribe to real-time posts authored by a specific user
export const subscribeToUserPosts = (userId: string, callback: (posts: Post[]) => void) => {
  let isDone = false;
  try {
    const q = query(
      collection(db, 'posts'), 
      where('userId', '==', userId)
    );
    
    const unsubscribe = onSnapshot(q, (querySnapshot) => {
      isDone = true;
      const posts: Post[] = [];
      querySnapshot.forEach((doc) => {
        posts.push({ id: doc.id, ...doc.data() } as Post);
      });
      // In-memory sort by createdAt descending to avoid composite index requirement
      posts.sort((a, b) => {
        const timeA = (a.createdAt as any)?.toMillis?.() || (a.createdAt as any)?.seconds * 1000 || 0;
        const timeB = (b.createdAt as any)?.toMillis?.() || (b.createdAt as any)?.seconds * 1000 || 0;
        return timeB - timeA;
      });
      callback(posts);
    }, async (error) => {
      console.warn("Realtime user posts subscription failed, attempting fallback query:", error);
      if (!isDone) {
        try {
          const fallbackSnap = await getDocs(query(collection(db, 'posts'), limit(60)));
          const userPosts: Post[] = [];
          fallbackSnap.forEach(d => {
            const data = d.data();
            if (data.userId === userId) {
              userPosts.push({ id: d.id, ...data } as Post);
            }
          });
          userPosts.sort((a, b) => {
            const timeA = (a.createdAt as any)?.toMillis?.() || (a.createdAt as any)?.seconds * 1000 || 0;
            const timeB = (b.createdAt as any)?.toMillis?.() || (b.createdAt as any)?.seconds * 1000 || 0;
            return timeB - timeA;
          });
          callback(userPosts);
        } catch (e) {
          console.error("Fallback getDocs also failed:", e);
          callback([]);
        }
      }
    });

    return unsubscribe;
  } catch (err) {
    console.error("Error creating user posts listener:", err);
    callback([]);
    return () => {};
  }
};

// Fetch feed posts once
export const getFeedPosts = async (limitCount: number = 20) => {
  try {
    const q = query(
      collection(db, 'posts'), 
      orderBy('createdAt', 'desc'),
      limit(limitCount)
    );
    const snapshot = await getDocs(q);
    const posts: Post[] = [];
    snapshot.forEach((doc) => {
      posts.push({ id: doc.id, ...doc.data() } as Post);
    });
    return { success: true, posts };
  } catch (error: unknown) {
    console.error("Error getting feed posts:", error);
    return { success: false, error: (error as Error).message };
  }
};

// Fetch single post by ID
export const getPostById = async (postId: string) => {
  try {
    const postRef = doc(db, 'posts', postId);
    const postSnap = await getDoc(postRef);
    if (postSnap.exists()) {
      return { success: true, post: { id: postSnap.id, ...postSnap.data() } as Post };
    }
    return { success: false, error: "Post not found" };
  } catch (error: unknown) {
    console.error("Error getting post by ID:", error);
    return { success: false, error: (error as Error).message };
  }
};

// Toggle a like on a post
export const toggleLike = async (postId: string, userId: string) => {
  try {
    const postRef = doc(db, 'posts', postId);
    const postSnap = await getDoc(postRef);

    if (postSnap.exists()) {
      const postData = postSnap.data() as Post;
      const isLiked = postData.likes?.includes(userId);

      await updateDoc(postRef, {
        likes: isLiked ? arrayRemove(userId) : arrayUnion(userId)
      });
      
      if (!isLiked && postData.userId !== userId) {
        (async () => {
          try {
            const { getUserById } = await import('./users');
            const userRes = await getUserById(userId);
            const likerName = userRes.success && userRes.user ? userRes.user.fullName : 'Someone';
            
            const title = "New Like";
            const messageBody = `${likerName} liked your post.`;
            
            const { createNotification } = await import('./notifications');
            await createNotification({
              userId: postData.userId,
              type: "like",
              title,
              message: messageBody,
              link: `/feed?postId=${postData.id}#post-${postData.id}`,
              targetId: postData.id,
              senderId: userId,
              senderName: likerName,
              senderAvatar: userRes.success && userRes.user ? userRes.user.avatar : ''
            });

            void sendPushNotification({
                userId: postData.userId,
                title,
                body: messageBody,
                url: `/feed?postId=${postData.id}#post-${postData.id}`
              });
          } catch (e) {
            console.error(e);
          }
        })();
      }

      return { success: true, isLiked: !isLiked };
    }
    return { success: false, error: "Post not found" };
  } catch (error: unknown) {
    console.error("Error toggling like:", error);
    return { success: false, error: (error as Error).message };
  }
};

export interface Comment {
  id: string;
  userId: string;
  user: {
    name: string;
    handle: string;
    avatar: string;
    subscriptionTier?: string;
  };
  content: string;
  createdAt: string;
  replyToId?: string;
  isHidden?: boolean;
}

// Add a comment to a post
export const addComment = async (postId: string, user: UserProfile, content: string, replyToId?: string) => {
  try {
    const postRef = doc(db, 'posts', postId);
    const postSnap = await getDoc(postRef);

    if (postSnap.exists()) {
      const postData = postSnap.data() as Post;
      const newComment: Comment = {
        id: Date.now().toString(),
        userId: user.uid,
        user: {
          name: user.fullName,
          handle: user.username,
          avatar: user.avatar || user.fullName.substring(0, 2).toUpperCase(),
        ...(user.subscriptionTier && { subscriptionTier: user.subscriptionTier })
      },
        content: sanitizeText(content, 1000),
        createdAt: new Date().toISOString(),
        ...(replyToId && { replyToId })
      };

      const currentComments = postSnap.data().comments || [];
      await updateDoc(postRef, {
        comments: [...currentComments, newComment],
        commentsCount: (postSnap.data().commentsCount || 0) + 1
      });

      // Trigger real-time notifications for replies, post author, and mentions
      (async () => {
        try {
          const { createNotification } = await import('./notifications');
          const notifiedUserIds = new Set<string>();

          if (replyToId) {
            const parentComment = currentComments.find((c: Comment) => c.id === replyToId);
            if (parentComment && parentComment.userId !== user.uid) {
              notifiedUserIds.add(parentComment.userId);
              const title = "New Reply";
              const messageBody = `${user.fullName} replied to your comment.`;
              
              const replyUrl = `/feed?postId=${postData.id}&commentId=${newComment.id}&openComments=true#comment-${newComment.id}`;
              await createNotification({
                userId: parentComment.userId,
                type: "comment",
                title,
                message: messageBody,
                link: replyUrl,
                targetId: postData.id,
                senderId: user.uid,
                senderName: user.fullName,
                senderAvatar: user.avatar || ''
              });

              void sendPushNotification({
                  userId: parentComment.userId,
                  title,
                  body: messageBody,
                  url: replyUrl
                });
            }
          }

          if (postData.userId !== user.uid && !notifiedUserIds.has(postData.userId)) {
            notifiedUserIds.add(postData.userId);
            const title = "New Comment";
            const messageBody = `${user.fullName} commented on your post.`;
            
            const commentUrl = `/feed?postId=${postData.id}&commentId=${newComment.id}&openComments=true#comment-${newComment.id}`;
            await createNotification({
              userId: postData.userId,
              type: "comment",
              title,
              message: messageBody,
              link: commentUrl,
              targetId: postData.id,
              senderId: user.uid,
              senderName: user.fullName,
              senderAvatar: user.avatar || ''
            });

            void sendPushNotification({
                userId: postData.userId,
                title,
                body: messageBody,
                url: commentUrl
              });
          }

          const mentionMatches = content.match(/@([a-zA-Z0-9_]+)/g);
          if (mentionMatches && mentionMatches.length > 0) {
            const { getAllUsers } = await import('./users');
            const usersRes = await getAllUsers();
            if (usersRes.success && usersRes.users) {
              const handles = new Set(mentionMatches.map(m => m.substring(1).trim().toLowerCase()));
              for (const targetUser of usersRes.users) {
                if (
                  targetUser.username &&
                  handles.has(targetUser.username.trim().toLowerCase()) && 
                  targetUser.uid !== user.uid && 
                  !notifiedUserIds.has(targetUser.uid)
                ) {
                  notifiedUserIds.add(targetUser.uid);
                  const title = "New Mention";
                  const messageBody = `${user.fullName} mentioned you in a ${replyToId ? 'reply' : 'comment'}.`;

                  const mentionUrl = `/feed?postId=${postData.id}&commentId=${newComment.id}&openComments=true#comment-${newComment.id}`;
                  await createNotification({
                    userId: targetUser.uid,
                    type: "mention" as any,
                    title,
                    message: messageBody,
                    link: mentionUrl,
                    targetId: postData.id,
                    senderId: user.uid,
                    senderName: user.fullName,
                    senderAvatar: user.avatar || ''
                  });

                  void sendPushNotification({
                      userId: targetUser.uid,
                      title,
                      body: messageBody,
                      url: mentionUrl
                    });
                }
              }
            }
          }
        } catch (e) {
          console.error("Error creating comment notification:", e);
        }
      })();

      return { success: true, commentId: newComment.id };
    }
    return { success: false, error: "Post not found" };
  } catch (error: unknown) {
    console.error("Error adding comment:", error);
    return { success: false, error: (error as Error).message };
  }
};

// Update a comment
export const updateComment = async (postId: string, commentId: string, newContent: string) => {
  try {
    const postRef = doc(db, 'posts', postId);
    const postSnap = await getDoc(postRef);

    if (postSnap.exists()) {
      const sanitized = sanitizeText(newContent, 1000);
      const currentComments = postSnap.data().comments || [];
      const updatedComments = currentComments.map((c: Comment) => {
        if (c.id === commentId) {
          return { ...c, content: sanitized };
        }
        return c;
      });
      
      await updateDoc(postRef, { comments: updatedComments });
      return { success: true };
    }
    return { success: false, error: "Post not found" };
  } catch (error: unknown) {
    console.error("Error updating comment:", error);
    return { success: false, error: (error as Error).message };
  }
};

// Delete a comment
export const deleteComment = async (postId: string, commentId: string) => {
  try {
    const postRef = doc(db, 'posts', postId);
    const postSnap = await getDoc(postRef);

    if (!postSnap.exists()) {
      return { success: false, error: "Post not found" };
    }

    const currentComments = (postSnap.data().comments || []) as Comment[];

    // Collect the selected comment and every descendant reply.
    const childrenByParent = new Map<string, string[]>();
    for (const comment of currentComments) {
      if (!comment.replyToId) continue;
      const children = childrenByParent.get(comment.replyToId) || [];
      children.push(comment.id);
      childrenByParent.set(comment.replyToId, children);
    }

    const idsToRemove = new Set<string>();
    const queue = [commentId];

    for (let index = 0; index < queue.length; index++) {
      const currentId = queue[index];
      if (idsToRemove.has(currentId)) continue;

      idsToRemove.add(currentId);
      queue.push(...(childrenByParent.get(currentId) || []));
    }

    const updatedComments = currentComments.filter(
      comment => !idsToRemove.has(comment.id)
    );
    const removedCount = currentComments.length - updatedComments.length;

    await updateDoc(postRef, {
      comments: updatedComments,
      commentsCount: Math.max(
        0,
        (postSnap.data().commentsCount || 0) - removedCount
      )
    });

    return { success: true };
  } catch (error: unknown) {
    console.error("Error deleting comment:", error);
    return { success: false, error: (error as Error).message };
  }
};

// Toggle save a post for a user
export const toggleSavePost = async (postId: string, userId: string) => {
  try {
    const userRef = doc(db, 'users', userId);
    const userSnap = await getDoc(userRef);

    if (userSnap.exists()) {
      const userData = userSnap.data();
      const savedPosts = userData.savedPosts || [];
      const isSaved = savedPosts.includes(postId);

      await updateDoc(userRef, {
        savedPosts: isSaved ? arrayRemove(postId) : arrayUnion(postId)
      });
      return { success: true, isSaved: !isSaved };
    }
    return { success: false, error: "User not found" };
  } catch (error: unknown) {
    console.error("Error saving post:", error);
    return { success: false, error: (error as Error).message };
  }
};

// Delete a post
export const deletePost = async (postId: string) => {
  try {
    const postRef = doc(db, 'posts', postId);
    await deleteDoc(postRef);
    return { success: true };
  } catch (error: unknown) {
    console.error("Error deleting post:", error);
    return { success: false, error: (error as Error).message };
  }
};

// Toggle comment visibility
export const toggleCommentVisibility = async (postId: string, commentId: string, isHidden: boolean) => {
  try {
    const postRef = doc(db, 'posts', postId);
    const postSnap = await getDoc(postRef);

    if (postSnap.exists()) {
      const currentComments = postSnap.data().comments || [];
      const updatedComments = currentComments.map((c: any) => {
        if (c.id === commentId) {
          return { ...c, isHidden };
        }
        return c;
      });

      await updateDoc(postRef, { comments: updatedComments });
      return { success: true };
    }
    return { success: false, error: 'Post not found' };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
};






