import type { UserProfile } from '../store/useAuthStore';

export const PROFILE_THEMES: Record<string, { label: string; colors: [string, string, string]; accent: string }> = {
  default: { label: 'Rhockstar', colors: ['#4c1d95', '#1e1b4b', '#060916'], accent: '#a855f7' },
  purple: { label: 'Neon Purple', colors: ['#7e22ce', '#a21caf', '#090314'], accent: '#c084fc' },
  ocean: { label: 'Ocean', colors: ['#0369a1', '#1d4ed8', '#031329'], accent: '#38bdf8' },
  emerald: { label: 'Emerald', colors: ['#047857', '#0f766e', '#021c13'], accent: '#34d399' },
  rose: { label: 'Rose', colors: ['#be123c', '#9d174d', '#1f0614'], accent: '#fb7185' },
  amber: { label: 'Gold', colors: ['#b45309', '#92400e', '#1c1303'], accent: '#fbbf24' },
};

export function getProfileTheme(key?: string) {
  return PROFILE_THEMES[key || 'default'] || PROFILE_THEMES.default;
}

export function calculateProfileProgress(profile: UserProfile | null | undefined) {
  if (!profile) return { percentage: 0, missing: ['Sign in'] };
  const checks: Array<{ ok: boolean; label: string }> = [
    { ok: Boolean(profile.fullName?.trim()), label: 'Full Name' },
    { ok: Boolean(profile.avatar?.trim()), label: 'Profile Photo' },
    { ok: Boolean(profile.headline?.trim()), label: 'Professional Headline' },
    { ok: Boolean(profile.bio?.trim()), label: 'Bio / About' },
    {
      ok: Boolean(
        typeof profile.location === 'string'
          ? profile.location.trim()
          : profile.location?.city?.trim()
      ),
      label: 'City / Location',
    },
    { ok: Boolean(profile.skills && profile.skills.length > 0), label: 'Skills' },
    { ok: Boolean(profile.education?.trim() || profile.resumeUrl?.trim()), label: 'Education or Resume' },
  ];
  const done = checks.filter((c) => c.ok).length;
  const percentage = Math.round((done / checks.length) * 100);
  return {
    percentage,
    missing: checks.filter((c) => !c.ok).map((c) => c.label),
  };
}
