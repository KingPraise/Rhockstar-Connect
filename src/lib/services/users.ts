import { db } from '../firebase';
import { 
  collection, 
  getDocs,
  doc,
  getDoc,
  updateDoc,
  query,
  where,
  writeBatch,
  onSnapshot
} from 'firebase/firestore';

export interface UserBasic {
  uid: string;
  fullName: string;
  username: string;
  avatar: string;
  bio?: string;
  headline?: string;
  accountType?: string;
  location?: any;
  industry?: string;
  companySize?: string;
  foundedYear?: string;
  website?: string;
  portfolio?: string[];
  socialLinks?: Record<string, string>;
  datingActive?: boolean;
  datingInterests?: string[];
  datingGoals?: string;
  datingPhotos?: string[];
  datingPrompts?: Array<{ prompt: string; answer: string }>;
  datingVoiceIntro?: string;
  datingIncognito?: boolean;
  datingIcebreaker?: { prompt: string; audioUrl: string; duration?: number };
  subscriptionTier?: string;
  subscriptionStatus?: string;
  connections: number;
  lastLogin?: any;
  isOnline?: boolean;
  lastSeen?: any;
  role?: 'user' | 'admin' | 'employer';
  profileTheme?: string;
  stardomXP?: number;
  stardomRank?: string;
  streakCount?: number;
  longestStreak?: number;
  lastActiveDate?: string;
}

export const getAllUsers = async (excludeAdmins = true): Promise<{ success: boolean; users?: UserBasic[]; error?: string }> => {
  try {
    const usersRef = collection(db, 'users');
    const snapshot = await getDocs(usersRef);
    const users: UserBasic[] = [];
    
    snapshot.forEach((docSnap) => {
      const data = docSnap.data();
      // Exclude super admins from public listings if requested
      if (!excludeAdmins || data.role !== 'admin') {
        users.push({
          uid: docSnap.id,
          fullName: data.fullName || 'Unknown User',
          username: data.username || '',
          avatar: data.avatar || (data.fullName ? data.fullName.substring(0, 2).toUpperCase() : '??'),
          bio: data.bio || '',
          headline: data.headline || '',
          location: data.location,
          industry: data.industry,
          accountType: data.accountType,
          companySize: data.companySize,
          foundedYear: data.foundedYear,
          website: data.website,
          portfolio: data.portfolio,
          datingActive: data.datingActive,
          datingInterests: data.datingInterests,
          datingGoals: data.datingGoals,
          datingPhotos: data.datingPhotos,
          datingPrompts: data.datingPrompts,
          datingVoiceIntro: data.datingVoiceIntro,
          datingIncognito: data.datingIncognito,
          datingIcebreaker: data.datingIcebreaker,
          subscriptionTier: data.subscriptionTier,
          subscriptionStatus: data.subscriptionStatus,
          connections: data.connections || 0,
          lastLogin: data.lastSeen || data.lastLogin,
          isOnline: data.isOnline || false,
          lastSeen: data.lastSeen || data.lastLogin,
          role: data.role,
          stardomXP: Number(data.stardomXP || 0),
          stardomRank: data.stardomRank || 'Explorer',
          streakCount: Number(data.streakCount || 0),
          longestStreak: Number(data.longestStreak || 0),
        });
      }
    });

    return { success: true, users };
  } catch (error: unknown) {
    console.error("Error fetching users:", error);
    return { success: false, error: (error as Error).message };
  }
};

export const getUserById = async (userId: string): Promise<{ success: boolean; user?: any; error?: string }> => {
  try {
    const userRef = doc(db, 'users', userId);
    const docSnap = await getDoc(userRef);
    
    if (docSnap.exists()) {
      const data = docSnap.data();
      return { 
        success: true, 
        user: {
          uid: docSnap.id,
          ...data
        } 
      };
    }
    return { success: false, error: "User not found" };
  } catch (error: unknown) {
    console.error("Error fetching user:", error);
    return { success: false, error: (error as Error).message };
  }
};

export const getUserByUsername = async (username: string): Promise<{ success: boolean; user?: any; error?: string }> => {
  try {
    const clean = username.replace('@', '').trim();
    if (!clean) return { success: false, error: "Username is required" };

    const usersRef = collection(db, 'users');

    // 1. Try exact match
    let q = query(usersRef, where('username', '==', clean));
    let snapshot = await getDocs(q);

    // 2. Try lowercased match if different
    if (snapshot.empty && clean.toLowerCase() !== clean) {
      q = query(usersRef, where('username', '==', clean.toLowerCase()));
      snapshot = await getDocs(q);
    }

    // 3. Try matching 'handle' field if username was stored as handle
    if (snapshot.empty) {
      q = query(usersRef, where('handle', '==', clean));
      snapshot = await getDocs(q);
    }
    if (snapshot.empty && clean.toLowerCase() !== clean) {
      q = query(usersRef, where('handle', '==', clean.toLowerCase()));
      snapshot = await getDocs(q);
    }

    // 4. Try legacy whitespace variants (single or double space)
    if (snapshot.empty) {
      q = query(usersRef, where('username', '==', clean + ' '));
      snapshot = await getDocs(q);
    }
    if (snapshot.empty) {
      q = query(usersRef, where('username', '==', clean + '  '));
      snapshot = await getDocs(q);
    }

    // 5. Fallback: query all users and match case-insensitively
    if (snapshot.empty) {
      const allSnapshot = await getDocs(usersRef);
      const matchedDoc = allSnapshot.docs.find(d => {
        const u = d.data();
        return (u.username && u.username.trim().toLowerCase() === clean.toLowerCase()) ||
               (u.handle && u.handle.trim().toLowerCase() === clean.toLowerCase());
      });
      if (matchedDoc) {
        return {
          success: true,
          user: {
            uid: matchedDoc.id,
            ...matchedDoc.data()
          }
        };
      }
    }

    if (!snapshot.empty) {
      const docSnap = snapshot.docs[0];
      return { 
        success: true, 
        user: {
          uid: docSnap.id,
          ...docSnap.data()
        } 
      };
    }
    return { success: false, error: "User not found" };
  } catch (error: unknown) {
    console.error("Error fetching user by username:", error);
    return { success: false, error: (error as Error).message };
  }
};

const RESERVED_USERNAMES = [
  'admin', 'administrator', 'support', 'help', 'team', 'official', 'verified', 'verify', 
  'security', 'system', 'moderator', 'mod', 'staff', 'founder', 'ceo', 'owner', 'developer', 
  'dev', 'news', 'updates', 'blog', 'careers', 'jobs', 'ads', 'advertise', 'business', 
  'press', 'media', 'privacy', 'legal', 'terms', 'community', 'events', 'feedback', 
  'report', 'appeal', 'notifications', 'api', 'bot', 'ai', 'assistant', 'store', 'market', 
  'payments', 'wallet', 'rhockstarconnect', 'rhockstarnation', 
  'rhockstar_support', 'rhockstar_help', 'rhockstar_official', 'connectsupport', 'connectadmin'
];

export const updateUserProfile = async (
  userId: string,
  data: Partial<Omit<UserBasic, 'uid'>> & { bio?: string; headline?: string; location?: any; phone?: string; dob?: string; relationship?: string; isLocked?: boolean; profileTheme?: string }
) => {
  try {
    const userRef = doc(db, 'users', userId);
    const existingSnap = await getDoc(userRef);
    const existingData = existingSnap.exists() ? existingSnap.data() : {};
    const payload: Record<string, any> = { ...data };

    let usernameActuallyChanged = false;
    let previousUsername = existingData.username || '';

    if (payload.username !== undefined) {
      const cleanUsername = String(payload.username)
        .toLowerCase()
        .replace('@', '')
        .replace(/[^a-z0-9_]/g, '')
        .trim();

      if (cleanUsername.length < 3) {
        return { success: false, error: "Username must be at least 3 characters long." };
      }
      if (RESERVED_USERNAMES.includes(cleanUsername)) {
        return { success: false, error: "This username is reserved and cannot be used." };
      }

      if (cleanUsername === String(previousUsername).trim().toLowerCase()) {
        // Avoid redundant username writes or accidental overwrites when unchanged
        delete payload.username;
      } else {
        const collisionSnap = await getDocs(
          query(collection(db, 'users'), where('username', '==', cleanUsername))
        );
        const takenByOther = collisionSnap.docs.some((d) => d.id !== userId);
        if (takenByOther) {
          return { success: false, error: "This username is already taken. Please choose another." };
        }
        payload.username = cleanUsername;
        usernameActuallyChanged = true;
      }
    }

    await updateDoc(userRef, payload);

    if (usernameActuallyChanged) {
      try {
        const { addDoc, serverTimestamp } = await import('firebase/firestore');
        await addDoc(collection(db, 'audit_logs'), {
          userId,
          type: 'username_change',
          previousUsername,
          newUsername: payload.username,
          createdAt: serverTimestamp(),
        });
      } catch (auditErr) {
        console.warn("Could not write username audit log:", auditErr);
      }
    }

    // If avatar, name, or username changed, cascade updates to their posts and jobs in safe chunks
    if (payload.avatar !== undefined || payload.fullName !== undefined || payload.username !== undefined) {
      const updatesQueue: Array<{ ref: any; fields: Record<string, any> }> = [];

      const postsQuery = query(collection(db, 'posts'), where('userId', '==', userId));
      const postsSnap = await getDocs(postsQuery);
      postsSnap.docs.forEach(postDoc => {
        const postData = postDoc.data();
        if (postData.user) {
          updatesQueue.push({
            ref: postDoc.ref,
            fields: {
              'user.name': payload.fullName !== undefined ? payload.fullName : postData.user.name,
              'user.handle': payload.username !== undefined ? payload.username : postData.user.handle,
              'user.avatar': payload.avatar !== undefined ? payload.avatar : postData.user.avatar,
            },
          });
        }
      });

      const jobsQuery = query(collection(db, 'jobs'), where('companyId', '==', userId));
      const jobsSnap = await getDocs(jobsQuery);
      jobsSnap.docs.forEach(jobDoc => {
        const jobUpdates: Record<string, any> = {};
        if (payload.avatar !== undefined) jobUpdates.logo = payload.avatar;
        if (payload.fullName !== undefined) jobUpdates.company = payload.fullName;
        if (Object.keys(jobUpdates).length > 0) {
          updatesQueue.push({ ref: jobDoc.ref, fields: jobUpdates });
        }
      });

      for (let i = 0; i < updatesQueue.length; i += 400) {
        const chunk = updatesQueue.slice(i, i + 400);
        const batch = writeBatch(db);
        chunk.forEach(item => batch.update(item.ref, item.fields));
        await batch.commit();
      }
    }

    return { success: true };
  } catch (error: unknown) {
    console.error("Error updating user profile:", error);
    return { success: false, error: (error as Error).message };
  }
};

export const becomeEmployer = async (uid: string) => {
  return updateUserProfile(uid, { role: 'employer', accountType: 'employer' as any });
};

export const trackProfileView = async (viewedUid: string, viewerUid?: string) => {
  try {
    if (!viewedUid || viewedUid === viewerUid) return;
    const { doc, updateDoc, increment, setDoc } = await import('firebase/firestore');
    const { db } = await import('../firebase');
    const userRef = doc(db, 'users', viewedUid);
    await updateDoc(userRef, { profileViews: increment(1) }).catch(async () => {
      await setDoc(userRef, { profileViews: 1 }, { merge: true });
    });
  } catch (error) {
    console.error("Error tracking profile view:", error);
  }
};

export const listenToUserProfile = (uid: string, callback: (user: any) => void) => {
  return onSnapshot(doc(db, 'users', uid), (snapshot) => {
    if (snapshot.exists()) {
      callback({ uid: snapshot.id, ...snapshot.data() });
    }
  });
};

