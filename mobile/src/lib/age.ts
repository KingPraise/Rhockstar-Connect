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
  if (!ms) return 'Just now';
  const diffSec = Math.max(1, Math.floor((Date.now() - ms) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d`;
  const diffWk = Math.floor(diffDay / 7);
  return `${diffWk}w`;
}
