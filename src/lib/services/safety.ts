import { db } from '../firebase';
import {
  doc,
  setDoc,
  updateDoc,
  arrayUnion,
  arrayRemove,
  serverTimestamp,
} from 'firebase/firestore';
import { useAuthStore, UserProfile } from '@/store/useAuthStore';

export type ReportReason =
  | 'harassment'
  | 'spam_scam'
  | 'inappropriate_content'
  | 'copyright_ip'
  | 'underage_or_fake'
  | 'other';

export interface SubmitReportParams {
  targetId: string;
  targetType: 'post' | 'user' | 'message' | 'dating_profile';
  reporterId: string;
  reason: ReportReason;
  details?: string;
}

export async function submitSafetyReport(params: SubmitReportParams) {
  try {
    const safeKey = `${params.targetType}_${params.targetId}_${params.reporterId}`.replace(/[^a-zA-Z0-9_-]/g, '_');
    const reportRef = doc(db, 'reports', safeKey);

    await setDoc(
      reportRef,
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

    return { success: true };
  } catch (err: unknown) {
    console.error('Error submitting safety report:', err);
    return { success: false, error: (err as Error).message };
  }
}

export async function blockUser(currentUid: string, targetUid: string) {
  try {
    if (!currentUid || !targetUid || currentUid === targetUid) {
      return { success: false, error: 'Invalid user ID' };
    }

    await updateDoc(doc(db, 'users', currentUid), {
      blockedUsers: arrayUnion(targetUid),
    });

    const store = useAuthStore.getState();
    if (store.profile && store.profile.uid === currentUid) {
      const existing = ((store.profile as UserProfile & { blockedUsers?: string[] }).blockedUsers) || [];
      if (!existing.includes(targetUid)) {
        store.setProfile({
          ...store.profile,
          blockedUsers: [...existing, targetUid],
        } as UserProfile);
      }
    }

    return { success: true };
  } catch (err: unknown) {
    console.error('Error blocking user:', err);
    return { success: false, error: (err as Error).message };
  }
}

export async function unblockUser(currentUid: string, targetUid: string) {
  try {
    await updateDoc(doc(db, 'users', currentUid), {
      blockedUsers: arrayRemove(targetUid),
    });

    const store = useAuthStore.getState();
    if (store.profile && store.profile.uid === currentUid) {
      const existing = ((store.profile as UserProfile & { blockedUsers?: string[] }).blockedUsers) || [];
      store.setProfile({
        ...store.profile,
        blockedUsers: existing.filter((id) => id !== targetUid),
      } as UserProfile);
    }

    return { success: true };
  } catch (err: unknown) {
    console.error('Error unblocking user:', err);
    return { success: false, error: (err as Error).message };
  }
}

export function getBlockedUserIds(profile: UserProfile | null | undefined): string[] {
  if (!profile) return [];
  return ((profile as UserProfile & { blockedUsers?: string[] }).blockedUsers) || [];
}
