export function calculateAge(dobString?: string | null): number | null {
  if (!dobString || typeof dobString !== 'string') return null;
  const parsed = new Date(dobString);
  if (Number.isNaN(parsed.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - parsed.getFullYear();
  const monthDiff = today.getMonth() - parsed.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < parsed.getDate())) {
    age--;
  }
  if (age < 0 || age > 125) return null;
  return age;
}

export function formatDobIso(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatLocation(
  location?: { city?: string; state?: string; country?: string } | string
): string {
  if (!location) return '';
  if (typeof location === 'string') return location.trim();
  return [location.city, location.state, location.country].filter(Boolean).join(', ');
}

export function hasCityAndState(
  location?: { city?: string; state?: string; country?: string } | string
): boolean {
  if (!location) return false;
  if (typeof location === 'object') {
    return Boolean(location.city?.trim() && location.state?.trim());
  }
  const parts = location.split(',').map((s) => s.trim()).filter(Boolean);
  return parts.length >= 2;
}

export function toMillis(ts: unknown): number {
  if (!ts) return 0;
  if (typeof ts === 'number') return ts;
  if (typeof ts === 'string') {
    const t = Date.parse(ts);
    return Number.isNaN(t) ? 0 : t;
  }
  const obj = ts as { toMillis?: () => number; seconds?: number };
  if (typeof obj.toMillis === 'function') return obj.toMillis();
  if (typeof obj.seconds === 'number') return obj.seconds * 1000;
  return 0;
}

export function timeAgo(ts: unknown): string {
  const ms = toMillis(ts);
  if (!ms) return 'just now';
  const diff = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (diff < 60) return 'just now';
  if (diff < 3600) return `${Math.floor(diff / 60)}m`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h`;
  if (diff < 604800) return `${Math.floor(diff / 86400)}d`;
  return new Date(ms).toLocaleDateString();
}

/**
 * Real online status guard (prevents stale "always online" dots when app was closed/killed).
 * A user is only treated as online if isOnline === true AND lastSeen is within 3 minutes.
 */
export function isUserActuallyOnline(user?: { isOnline?: boolean; lastSeen?: unknown } | null): boolean {
  if (!user || user.isOnline !== true) return false;
  const lastSeenMs = toMillis(user.lastSeen);
  if (!lastSeenMs) return false;
  return Date.now() - lastSeenMs <= 3 * 60 * 1000;
}

export function getFollowersCount(u?: { followersCount?: number; stats?: { followers?: number } } | null): number {
  if (!u) return 0;
  return Math.max(Number(u.followersCount || 0), Number(u.stats?.followers || 0));
}

export function getConnectionsCount(
  u?: { connectionsCount?: number; connections?: number; stats?: { connections?: number } } | null
): number {
  if (!u) return 0;
  return Math.max(
    Number(u.connectionsCount || 0),
    Number(u.connections || 0),
    Number(u.stats?.connections || 0)
  );
}

export function getProfileViewsCount(u?: { profileViews?: number } | null): number {
  return Number(u?.profileViews || 0);
}

export function isVerifiedUser(u?: { subscriptionTier?: string; role?: string } | null): boolean {
  if (!u) return false;
  return u.subscriptionTier === 'pro' || u.subscriptionTier === 'elite' || u.role === 'admin';
}

export function getStardomInfo(xpRaw: number = 0) {
  const xp = Math.max(0, Number(xpRaw || 0));
  const tiers = [
    { rank: 'Explorer', level: 1, minXP: 0, maxXP: 199, color: '#94a3b8', icon: 'compass-outline' as const },
    { rank: 'Insider', level: 2, minXP: 200, maxXP: 499, color: '#38bdf8', icon: 'flash' as const },
    { rank: 'Connector', level: 3, minXP: 500, maxXP: 999, color: '#2dd4bf', icon: 'link' as const },
    { rank: 'Buzzmaker', level: 4, minXP: 1000, maxXP: 1999, color: '#10b981', icon: 'megaphone' as const },
    { rank: 'Trendsetter', level: 5, minXP: 2000, maxXP: 3999, color: '#a855f7', icon: 'rocket' as const },
    { rank: 'Influencer', level: 6, minXP: 4000, maxXP: 7499, color: '#f43f5e', icon: 'sparkles' as const },
    { rank: 'Superstar', level: 7, minXP: 7500, maxXP: 14999, color: '#f59e0b', icon: 'star' as const },
    { rank: 'Rhockstar', level: 8, minXP: 15000, maxXP: 999999, color: '#e2e8f0', icon: 'trophy' as const },
  ];
  let idx = 0;
  for (let i = tiers.length - 1; i >= 0; i--) {
    if (xp >= tiers[i].minXP) {
      idx = i;
      break;
    }
  }
  const current = tiers[idx];
  const next = idx < tiers.length - 1 ? tiers[idx + 1] : null;
  const pct = next ? Math.min(100, Math.round(((xp - current.minXP) / Math.max(1, next.minXP - current.minXP)) * 100)) : 100;
  return { current, next, xp, pct };
}
