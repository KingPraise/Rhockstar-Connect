import { create } from 'zustand';
import { doc, getDoc, increment, updateDoc } from 'firebase/firestore';
import { db } from './firebase';
import { getStardomInfo } from './age';

export type ActivityAction =
  | 'daily_checkin'
  | 'send_message'
  | 'create_post'
  | 'receive_reaction'
  | 'community_comment'
  | 'referral_success'
  | 'join_community';

export interface StardomTierInfo {
  rank: string;
  level: number;
  minXP: number;
  maxXP: number;
  color: string;
  description: string;
}

export const STARDOM_TIERS: StardomTierInfo[] = [
  { rank: 'Explorer', level: 1, minXP: 0, maxXP: 199, color: '#94a3b8', description: 'New member exploring communities and connecting across the platform' },
  { rank: 'Insider', level: 2, minXP: 200, maxXP: 499, color: '#38bdf8', description: 'Active contributor sharing ideas and engaging regularly' },
  { rank: 'Connector', level: 3, minXP: 500, maxXP: 999, color: '#2dd4bf', description: 'Master networker building valuable relationships and active chats' },
  { rank: 'Buzzmaker', level: 4, minXP: 1000, maxXP: 1999, color: '#10b981', description: 'Engagement driver creating lively discussions and threads' },
  { rank: 'Trendsetter', level: 5, minXP: 2000, maxXP: 3999, color: '#a855f7', description: 'High-impact creator whose posts shape platform conversations' },
  { rank: 'Influencer', level: 6, minXP: 4000, maxXP: 7499, color: '#f43f5e', description: 'Respected community leader with strong following and reach' },
  { rank: 'Superstar', level: 7, minXP: 7500, maxXP: 14999, color: '#f59e0b', description: 'Platform elite recognized for consistent daily value and streaks' },
  { rank: 'Rhockstar', level: 8, minXP: 15000, maxXP: 999999, color: '#e2e8f0', description: 'Legendary status — highest honor in the Rhockstar Connect ecosystem' },
];

const ACTION_XP_CONFIGS: Record<ActivityAction, { baseXP: number; maxPerDay?: number; maxPerHour?: number }> = {
  daily_checkin: { baseXP: 25, maxPerDay: 1 },
  send_message: { baseXP: 2, maxPerHour: 10 },
  create_post: { baseXP: 20, maxPerDay: 3 },
  receive_reaction: { baseXP: 5, maxPerDay: 20 },
  community_comment: { baseXP: 10, maxPerDay: 10 },
  referral_success: { baseXP: 50 },
  join_community: { baseXP: 15, maxPerDay: 2 },
};

const rateCache: Record<string, { day: number; hour: number; dStr: string; hStr: string }> = {};

function allowAction(uid: string, action: ActivityAction): boolean {
  const cfg = ACTION_XP_CONFIGS[action];
  const now = new Date();
  const dStr = now.toISOString().split('T')[0];
  const hStr = `${dStr}-${now.getHours()}`;
  const key = `${uid}:${action}`;
  const rec = rateCache[key] || { day: 0, hour: 0, dStr, hStr };
  if (rec.dStr !== dStr) { rec.dStr = dStr; rec.day = 0; }
  if (rec.hStr !== hStr) { rec.hStr = hStr; rec.hour = 0; }
  if (cfg.maxPerDay && rec.day >= cfg.maxPerDay) return false;
  if (cfg.maxPerHour && rec.hour >= cfg.maxPerHour) return false;
  rec.day += 1;
  rec.hour += 1;
  rateCache[key] = rec;
  return true;
}

export function getStreakMultiplier(streakCount: number = 1): number {
  if (streakCount >= 30) return 1.5;
  if (streakCount >= 7) return 1.25;
  if (streakCount >= 3) return 1.1;
  return 1.0;
}

interface GamificationUIState {
  levelUpRank: string | null;
  levelUpXP: number;
  stardomInfoOpen: boolean;
  triggerLevelUp: (rank: string, xp: number) => void;
  clearLevelUp: () => void;
  setStardomInfoOpen: (open: boolean) => void;
}

export const useGamificationStore = create<GamificationUIState>((set) => ({
  levelUpRank: null,
  levelUpXP: 0,
  stardomInfoOpen: false,
  triggerLevelUp: (levelUpRank, levelUpXP) => set({ levelUpRank, levelUpXP }),
  clearLevelUp: () => set({ levelUpRank: null }),
  setStardomInfoOpen: (stardomInfoOpen) => set({ stardomInfoOpen }),
}));

export async function awardUserXP(uid: string, action: ActivityAction): Promise<void> {
  if (!uid || !allowAction(uid, action)) return;
  try {
    const ref = doc(db, 'users', uid);
    const snap = await getDoc(ref);
    if (!snap.exists()) return;
    const data = snap.data();
    const currentXP = Number(data.stardomXP || 0);
    const streak = Number(data.streakCount || 1);
    const earned = Math.round(ACTION_XP_CONFIGS[action].baseXP * getStreakMultiplier(streak));
    const nextXP = currentXP + earned;
    const prevTier = getStardomInfo(currentXP).current;
    const nextTier = getStardomInfo(nextXP).current;

    await updateDoc(ref, {
      stardomXP: increment(earned),
      stardomRank: nextTier.rank,
      lastActiveDate: new Date().toISOString(),
    });

    if (nextTier.level > prevTier.level) {
      useGamificationStore.getState().triggerLevelUp(nextTier.rank, nextXP);
    }
  } catch {
    // Non-fatal XP failure
  }
}

export async function checkDailyStreak(uid: string): Promise<void> {
  if (!uid) return;
  try {
    const ref = doc(db, 'users', uid);
    const snap = await getDoc(ref);
    if (!snap.exists()) return;
    const data = snap.data();
    const now = new Date();
    const todayStr = now.toISOString().split('T')[0];
    const lastActive = data.lastActiveDate ? new Date(String(data.lastActiveDate)) : null;
    const currentStreak = Number(data.streakCount || 0);
    const longestStreak = Number(data.longestStreak || 0);

    if (lastActive && !Number.isNaN(lastActive.getTime())) {
      const lastStr = lastActive.toISOString().split('T')[0];
      if (lastStr === todayStr) return;
      const diffHours = (now.getTime() - lastActive.getTime()) / (1000 * 60 * 60);
      const nextStreak = diffHours <= 48 ? currentStreak + 1 : 1;
      await updateDoc(ref, {
        streakCount: nextStreak,
        longestStreak: Math.max(nextStreak, longestStreak),
        lastActiveDate: now.toISOString(),
      });
    } else {
      await updateDoc(ref, {
        streakCount: 1,
        longestStreak: Math.max(1, longestStreak),
        lastActiveDate: now.toISOString(),
      });
    }
    await awardUserXP(uid, 'daily_checkin');
  } catch {
    // Non-fatal
  }
}
