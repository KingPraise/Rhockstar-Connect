import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { User as FirebaseUser } from 'firebase/auth';

export const CACHED_PROFILE_KEY = 'rhockstar_mobile_cached_profile';
export const AI_WIDGET_VISIBLE_KEY = 'rhockstar_ai_widget_visible';

export interface UserExperienceItem {
  id?: string;
  role: string;
  company: string;
  period: string;
  description?: string;
}

export interface UserLocation {
  city?: string;
  state?: string;
  country?: string;
}

export interface UserProfile {
  uid: string;
  fullName: string;
  username: string;
  email: string;
  bio?: string;
  headline?: string;
  location?: UserLocation | string;
  avatar?: string;
  coverImage?: string;
  stats?: { posts: number; followers: number; following: number; connections: number };
  // Canonical top-level counters maintained by the Web/PWA
  followersCount?: number;
  connectionsCount?: number;
  connections?: number;
  postsCount?: number;
  profileViews?: number;
  phone?: string;
  dob?: string;
  relationship?: string;
  website?: string;
  skills?: string[];
  education?: string;
  certifications?: string[];
  portfolio?: string[];
  experience?: UserExperienceItem[];
  industry?: string;
  companySize?: string;
  foundedYear?: string;
  resumeUrl?: string;
  socialLinks?: Record<string, string>;
  visibility?: 'public' | 'connections' | 'private';
  notificationSettings?: {
    messages?: boolean;
    likesComments?: boolean;
    connections?: boolean;
    jobs?: boolean;
    dating?: boolean;
    announcements?: boolean;
  };
  isProfessional?: boolean;
  professionalCategory?: string;
  profileTheme?: string;
  datingActive?: boolean;
  datingSafetyAccepted?: boolean;
  datingInterests?: string[];
  datingGoals?: string;
  datingPhotos?: string[];
  datingPrompts?: Array<{ prompt: string; answer: string }>;
  datingVoiceIntro?: string;
  datingIcebreaker?: { prompt: string; audioUrl: string; duration?: number };
  datingIncognito?: boolean;
  role?: 'admin' | 'user';
  accountType?: 'standard' | 'employer';
  isBanned?: boolean;
  isBoosted?: boolean;
  boostedUntil?: string;
  subscriptionTier?: 'free' | 'pro' | 'elite';
  subscriptionStatus?: 'active' | 'inactive';
  subscriptionSource?: 'paid' | 'giveaway' | 'referral' | 'admin_grant';
  acquisitionType?: 'paid' | 'reward' | 'giveaway';
  premiumUntil?: string;
  savedPosts?: string[];
  blockedUsers?: string[];
  fcmTokens?: string[];
  referralCode?: string;
  referralCount?: number;
  claimedRewards?: string[];
  extraJobApps?: number;
  badges?: string[];
  stardomXP?: number;
  stardomRank?: string;
  streakCount?: number;
  longestStreak?: number;
  lastActiveDate?: string;
  isOnline?: boolean;
  createdAt?: unknown;
  lastSeen?: unknown;
  lastLogin?: unknown;
}

interface AuthState {
  user: FirebaseUser | null;
  profile: UserProfile | null;
  isGuest: boolean;
  aiWidgetVisible: boolean;
  isLoading: boolean;
  hasHydratedCache: boolean;
  unreadNotifications: number;
  unreadMessages: number;
  unreadCommunities: number;
  setUser: (user: FirebaseUser | null) => void;
  setProfile: (profile: UserProfile | null) => void;
  setGuest: (guest: boolean) => void;
  setAiWidgetVisible: (visible: boolean) => void;
  setLoading: (loading: boolean) => void;
  setHasHydratedCache: (ready: boolean) => void;
  setUnreadNotifications: (count: number) => void;
  setUnreadMessages: (count: number) => void;
  setUnreadCommunities: (count: number) => void;
  hydrateCachedProfile: () => Promise<UserProfile | null>;
  logoutState: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  profile: null,
  isGuest: false,
  aiWidgetVisible: true,
  isLoading: true,
  hasHydratedCache: false,
  unreadNotifications: 0,
  unreadMessages: 0,
  unreadCommunities: 0,
  setUser: (user) => set((s) => ({ user, isGuest: user ? false : s.isGuest })),
  setProfile: (profile) => {
    set({ profile });
    if (profile) {
      AsyncStorage.setItem(CACHED_PROFILE_KEY, JSON.stringify(profile)).catch(() => {});
    } else {
      AsyncStorage.removeItem(CACHED_PROFILE_KEY).catch(() => {});
    }
  },
  setGuest: (isGuest) => set({ isGuest }),
  setAiWidgetVisible: (aiWidgetVisible) => {
    set({ aiWidgetVisible });
    AsyncStorage.setItem(AI_WIDGET_VISIBLE_KEY, aiWidgetVisible ? '1' : '0').catch(() => {});
  },
  setLoading: (isLoading) => set({ isLoading }),
  setHasHydratedCache: (hasHydratedCache) => set({ hasHydratedCache }),
  setUnreadNotifications: (unreadNotifications) => set({ unreadNotifications }),
  setUnreadMessages: (unreadMessages) => set({ unreadMessages }),
  setUnreadCommunities: (unreadCommunities) => set({ unreadCommunities }),
  hydrateCachedProfile: async () => {
    try {
      const [raw, aiVis] = await Promise.all([
        AsyncStorage.getItem(CACHED_PROFILE_KEY),
        AsyncStorage.getItem(AI_WIDGET_VISIBLE_KEY),
      ]);
      if (aiVis !== null) {
        set({ aiWidgetVisible: aiVis !== '0' });
      }
      if (raw) {
        const parsed = JSON.parse(raw) as UserProfile;
        if (parsed?.uid) {
          set({ profile: parsed, hasHydratedCache: true });
          return parsed;
        }
      }
    } catch {
      // Ignore corrupt cache
    }
    set({ hasHydratedCache: true });
    return null;
  },
  logoutState: () => {
    AsyncStorage.removeItem(CACHED_PROFILE_KEY).catch(() => {});
    set({
      user: null,
      profile: null,
      isGuest: false,
      isLoading: false,
      unreadNotifications: 0,
      unreadMessages: 0,
      unreadCommunities: 0,
    });
  },
}));
