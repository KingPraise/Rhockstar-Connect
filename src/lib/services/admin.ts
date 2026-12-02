import { db, auth } from '../firebase';
import { 
  collection, 
  getDocs, 
  doc, 
  getDoc, 
  setDoc, 
  updateDoc, 
  deleteDoc, 
  query, 
  where, 
  orderBy, 
  serverTimestamp,
  addDoc
} from 'firebase/firestore';

export interface AdminUser {
  uid: string;
  fullName: string;
  username: string;
  email: string;
  avatar?: string;
  role?: 'admin' | 'user';
  subscriptionTier?: 'free' | 'pro' | 'elite';
  subscriptionStatus?: 'active' | 'inactive';
  subscriptionSource?: 'paid' | 'giveaway' | 'referral' | 'admin_grant';
  acquisitionType?: 'paid' | 'reward' | 'giveaway';
  premiumUntil?: string;
  isBanned?: boolean;
  isBoosted?: boolean;
  createdAt?: any;
  lastLogin?: any;
  referralCount?: number;
}

export interface AdminReport {
  id: string;
  reporterId: string;
  reporterName: string;
  targetId: string;
  targetType: 'post' | 'user' | 'message' | 'comment';
  reason: string;
  details?: string;
  contentSnippet?: string;
  status: 'pending' | 'resolved' | 'dismissed';
  createdAt: any;
}

export interface AdminSettingsData {
  maintenanceMode: boolean;
  announcementBanner: string;
  allowRegistrations: boolean;
  referralMultiplier: number;
  featuredSpotlightPrice: number;
}

// 1. USER MANAGEMENT
export const getAllUsersAdmin = async (): Promise<{ success: boolean; users: AdminUser[]; error?: string }> => {
  try {
    const usersRef = collection(db, 'users');
    const snapshot = await getDocs(usersRef);
    const users: AdminUser[] = snapshot.docs.map(docSnap => ({
      uid: docSnap.id,
      ...docSnap.data()
    })) as AdminUser[];

    return { success: true, users };
  } catch (error: unknown) {
    console.error('Error fetching admin users:', error);
    return { success: false, users: [], error: (error as Error).message };
  }
};

export const updateUserRole = async (userId: string, role: 'admin' | 'user') => {
  try {
    const userRef = doc(db, 'users', userId);
    await updateDoc(userRef, { role });
    return { success: true };
  } catch (error: unknown) {
    return { success: false, error: (error as Error).message };
  }
};

export const toggleUserBan = async (userId: string, isBanned: boolean) => {
  try {
    const userRef = doc(db, 'users', userId);
    await updateDoc(userRef, { isBanned });
    return { success: true };
  } catch (error: unknown) {
    return { success: false, error: (error as Error).message };
  }
};

export const deleteUserAdmin = async (userId: string) => {
  try {
    const currentUser = auth.currentUser;
    if (currentUser) {
      const token = await currentUser.getIdToken();
      const res = await fetch('/api/admin/users/delete', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ targetUid: userId })
      });
      if (res.ok) {
        return { success: true };
      }
    }

    // Direct Firestore fallback
    const userRef = doc(db, 'users', userId);
    await deleteDoc(userRef);
    return { success: true };
  } catch (error: unknown) {
    return { success: false, error: (error as Error).message };
  }
};

// 2. SUBSCRIPTION MANAGEMENT
export const grantUserSubscription = async (
  userId: string, 
  tier: 'pro' | 'elite' | 'free', 
  days: number = 30
) => {
  try {
    const userRef = doc(db, 'users', userId);
    const now = new Date();
    
    if (tier === 'free') {
      await updateDoc(userRef, {
        subscriptionTier: 'free',
        subscriptionStatus: 'inactive',
        premiumUntil: null
      });
    } else {
      const expiryDate = new Date();
      expiryDate.setDate(now.getDate() + days);

      await updateDoc(userRef, {
        subscriptionTier: tier,
        subscriptionStatus: 'active',
        subscriptionSource: 'giveaway',
        acquisitionType: 'giveaway',
        premiumUntil: expiryDate.toISOString(),
        subscriptionRemindersSent: []
      });
    }

    return { success: true };
  } catch (error: unknown) {
    return { success: false, error: (error as Error).message };
  }
};

// 3. REPORTS MODERATION
export const getSystemReports = async (): Promise<{ success: boolean; reports: AdminReport[]; error?: string }> => {
  try {
    const reportsRef = collection(db, 'reports');
    const snapshot = await getDocs(reportsRef);
    const reports: AdminReport[] = snapshot.docs.map(docSnap => ({
      id: docSnap.id,
      ...docSnap.data()
    })) as AdminReport[];

    // In-memory sort by newest first
    reports.sort((a, b) => {
      const aTime = a.createdAt?.seconds || 0;
      const bTime = b.createdAt?.seconds || 0;
      return bTime - aTime;
    });

    return { success: true, reports };
  } catch (error: unknown) {
    console.error('Error fetching admin reports:', error);
    return { success: false, reports: [], error: (error as Error).message };
  }
};

export const createSystemReport = async (reportData: Omit<AdminReport, 'id' | 'status' | 'createdAt'>) => {
  try {
    const reportsRef = collection(db, 'reports');
    await addDoc(reportsRef, {
      ...reportData,
      status: 'pending',
      createdAt: serverTimestamp()
    });
    return { success: true };
  } catch (error: unknown) {
    return { success: false, error: (error as Error).message };
  }
};

export const resolveReport = async (
  reportId: string, 
  action: 'dismiss' | 'delete_content' | 'ban_user',
  targetId?: string,
  targetType?: string
) => {
  try {
    const reportRef = doc(db, 'reports', reportId);
    
    if (action === 'dismiss') {
      await updateDoc(reportRef, { status: 'dismissed' });
    } else if (action === 'delete_content' && targetId && targetType === 'post') {
      await deleteDoc(doc(db, 'posts', targetId));
      await updateDoc(reportRef, { status: 'resolved' });
    } else if (action === 'ban_user' && targetId) {
      await updateDoc(doc(db, 'users', targetId), { isBanned: true });
      await updateDoc(reportRef, { status: 'resolved' });
    } else {
      await updateDoc(reportRef, { status: 'resolved' });
    }

    return { success: true };
  } catch (error: unknown) {
    return { success: false, error: (error as Error).message };
  }
};

// 4. PLATFORM SETTINGS
export const getAdminSettings = async (): Promise<AdminSettingsData> => {
  try {
    const settingsRef = doc(db, 'settings', 'global');
    const docSnap = await getDoc(settingsRef);
    if (docSnap.exists()) {
      return docSnap.data() as AdminSettingsData;
    }
  } catch (error) {
    console.error('Error reading admin settings:', error);
  }

  // Default Fallback Settings
  return {
    maintenanceMode: false,
    announcementBanner: "Welcome to Rhockstar Connect! Connect, Collaborate & Discover Opportunities.",
    allowRegistrations: true,
    referralMultiplier: 1,
    featuredSpotlightPrice: 9.99
  };
};

export const updateAdminSettings = async (settingsData: Partial<AdminSettingsData>) => {
  try {
    const settingsRef = doc(db, 'settings', 'global');
    await setDoc(settingsRef, settingsData, { merge: true });
    return { success: true };
  } catch (error: unknown) {
    return { success: false, error: (error as Error).message };
  }
};

// 5. SUPER ADMIN PROFILE
export const updateAdminProfile = async (
  userId: string,
  data: { fullName?: string; avatar?: string; bio?: string; headline?: string; username?: string }
) => {
  try {
    const userRef = doc(db, 'users', userId);
    await updateDoc(userRef, data);

    // If avatar, name, or username changed, update all their posts, comments, jobs, and notifications
    if (data.avatar !== undefined || data.fullName !== undefined || data.username !== undefined) {
      const { writeBatch } = await import('firebase/firestore');
      const batch = writeBatch(db);
      let count = 0;

      // 1. Update Posts authored by admin
      const postsQuery = query(collection(db, 'posts'), where('userId', '==', userId));
      const postsSnap = await getDocs(postsQuery);
      postsSnap.docs.forEach(postDoc => {
        const postData = postDoc.data();
        if (postData.user) {
          batch.update(postDoc.ref, {
            'user.name': data.fullName !== undefined ? data.fullName : postData.user.name,
            'user.handle': data.username !== undefined ? data.username : postData.user.handle,
            'user.avatar': data.avatar !== undefined ? data.avatar : postData.user.avatar,
          });
          count++;
        }
      });

      // 2. Update Comments left by admin on ANY post
      const allPostsQuery = query(collection(db, 'posts'));
      const allPostsSnap = await getDocs(allPostsQuery);
      allPostsSnap.docs.forEach(postDoc => {
        const postData = postDoc.data();
        if (postData.comments && Array.isArray(postData.comments)) {
          let updated = false;
          const newComments = postData.comments.map((comment: any) => {
            if (comment.userId === userId) {
              updated = true;
              return {
                ...comment,
                userName: data.fullName !== undefined ? data.fullName : comment.userName,
                userAvatar: data.avatar !== undefined ? data.avatar : comment.userAvatar,
              };
            }
            return comment;
          });
          
          if (updated) {
            batch.update(postDoc.ref, { comments: newComments });
            count++;
          }
        }
      });

      // 3. Update Jobs posted by admin
      const jobsQuery = query(collection(db, 'jobs'), where('companyId', '==', userId));
      const jobsSnap = await getDocs(jobsQuery);
      jobsSnap.docs.forEach(jobDoc => {
        const updates: any = {};
        if (data.avatar !== undefined) updates.logo = data.avatar;
        if (data.fullName !== undefined) updates.company = data.fullName;
        
        if (Object.keys(updates).length > 0) {
          batch.update(jobDoc.ref, updates);
          count++;
        }
      });

      // 4. Update Notifications where admin is the sender
      const notifQuery = query(collection(db, 'notifications'), where('senderId', '==', userId));
      const notifSnap = await getDocs(notifQuery);
      notifSnap.docs.forEach(notifDoc => {
        const updates: any = {};
        if (data.avatar !== undefined) updates.senderAvatar = data.avatar;
        if (data.fullName !== undefined) updates.senderName = data.fullName;
        
        if (Object.keys(updates).length > 0) {
          batch.update(notifDoc.ref, updates);
          count++;
        }
      });

      if (count > 0) {
        await batch.commit();
      }
    }

    return { success: true };
  } catch (error: unknown) {
    return { success: false, error: (error as Error).message };
  }
};

// 6. REFERRALS & REWARDS TRACKING
export interface AdminReferralLog {
  id: string;
  referrerId: string;
  referrerName: string;
  referredUserId: string;
  referredName: string;
  codeUsed: string;
  createdAt: any;
}

export const getAdminReferralOverview = async () => {
  try {
    const [referralsSnap, usersSnap] = await Promise.all([
      getDocs(collection(db, 'referrals')),
      getDocs(collection(db, 'users')),
    ]);

    const logs: AdminReferralLog[] = referralsSnap.docs.map(docSnap => ({
      id: docSnap.id,
      ...docSnap.data()
    })) as AdminReferralLog[];

    // Aggregate from referral logs first
    const userCounts: Record<string, { name: string; count: number; code: string }> = {};
    logs.forEach(log => {
      const key = log.referrerId || log.referrerName || 'Unknown';
      if (!userCounts[key]) {
        userCounts[key] = {
          name: log.referrerName || 'Anonymous',
          count: 0,
          code: log.codeUsed || 'N/A'
        };
      }
      userCounts[key].count += 1;
    });

    // Reconcile with users.referralCount so all active referrers are always counted accurately
    usersSnap.docs.forEach(docSnap => {
      const u = docSnap.data();
      const count = Number(u.referralCount || 0);
      if (count > 0) {
        const existing = userCounts[docSnap.id];
        if (!existing) {
          userCounts[docSnap.id] = {
            name: u.fullName || u.username || 'Member',
            count,
            code: u.referralCode || u.username || 'N/A',
          };
        } else if (count > existing.count) {
          existing.count = count;
        }
      }
    });

    const leaderboard = Object.entries(userCounts)
      .map(([id, info]) => ({ id, ...info }))
      .sort((a, b) => b.count - a.count);

    const totalReferrals = leaderboard.reduce((sum, item) => sum + item.count, 0);

    return {
      success: true,
      totalReferrals,
      leaderboard,
      logs: logs.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0))
    };
  } catch (error: unknown) {
    console.error('Error fetching admin referral overview:', error);
    return {
      success: false,
      totalReferrals: 0,
      leaderboard: [],
      logs: [],
      error: (error as Error).message
    };
  }
};

export const grantUserBonusReferrals = async (userId: string, daysToGrant: number) => {
  try {
    const userRef = doc(db, 'users', userId);
    const userSnap = await getDoc(userRef);

    if (userSnap.exists()) {
      const userData = userSnap.data();
      const currentExpiry = userData.premiumUntil ? new Date(userData.premiumUntil) : new Date();

      if (currentExpiry < new Date()) {
        currentExpiry.setTime(new Date().getTime());
      }
      currentExpiry.setDate(currentExpiry.getDate() + daysToGrant);

      await updateDoc(userRef, {
        subscriptionTier: 'pro',
        subscriptionStatus: 'active',
        premiumUntil: currentExpiry.toISOString()
      });
      return { success: true };
    }
    return { success: false, error: "User not found" };
  } catch (error: unknown) {
    return { success: false, error: (error as Error).message };
  }
};

export const resetReferralCountsAdmin = async (
  mode: 'single' | 'all',
  targetUid?: string
): Promise<{ success: boolean; message?: string; error?: string }> => {
  try {
    const { auth } = await import('@/lib/firebase');
    const token = await auth.currentUser?.getIdToken(true);
    if (!token) {
      return { success: false, error: 'Session expired. Please log in again.' };
    }

    const res = await fetch('/api/admin/referrals/reset', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ mode, targetUid }),
    });

    const data = await res.json().catch(() => ({}));
    if (res.ok && data.success) {
      return { success: true, message: data.message };
    }
    return { success: false, error: data.error || 'Failed to reset referral counts' };
  } catch (error: unknown) {
    return { success: false, error: (error as Error).message };
  }
};
