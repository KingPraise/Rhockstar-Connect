"use client";

import { triggerHaptic } from '@/lib/mobile/capacitorBridge';

const SOUND_PREF_KEY = 'rhockstar_sound_enabled';
const SOUND_TONE_KEY = 'rhockstar_sound_tone';
const VIBRATION_PREF_KEY = 'rhockstar_vibration_enabled';

export type NotificationToneId = 'crystal' | 'bell' | 'pulse' | 'alert';

export const NOTIFICATION_TONES: Array<{ id: NotificationToneId; label: string; description: string }> = [
  { id: 'crystal', label: 'Crystal Chime', description: 'Bright two-note harmonic chime' },
  { id: 'bell', label: 'Vibrant Bell', description: 'Clear resonant notification bell' },
  { id: 'pulse', label: 'Double Pulse', description: 'Crisp modern dual-tone ping' },
  { id: 'alert', label: 'Alert Pop', description: 'Bold three-note attention chime' },
];

export function isNotificationSoundEnabled(): boolean {
  if (typeof window === 'undefined') return true;
  const stored = localStorage.getItem(SOUND_PREF_KEY);
  return stored === null ? true : stored === 'true';
}

export function setNotificationSoundEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(SOUND_PREF_KEY, enabled ? 'true' : 'false');
}

export function getNotificationTone(): NotificationToneId {
  if (typeof window === 'undefined') return 'crystal';
  const stored = localStorage.getItem(SOUND_TONE_KEY) as NotificationToneId | null;
  return stored && NOTIFICATION_TONES.some((t) => t.id === stored) ? stored : 'crystal';
}

export function setNotificationTone(tone: NotificationToneId): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(SOUND_TONE_KEY, tone);
}

export function isNotificationVibrationEnabled(): boolean {
  if (typeof window === 'undefined') return true;
  const stored = localStorage.getItem(VIBRATION_PREF_KEY);
  return stored === null ? true : stored === 'true';
}

export function setNotificationVibrationEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(VIBRATION_PREF_KEY, enabled ? 'true' : 'false');
}

function scheduleNote(
  ctx: AudioContext,
  freq: number,
  startOffset: number,
  duration: number,
  peakGain: number,
  type: OscillatorType = 'triangle'
) {
  const now = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(peakGain, now + 0.018);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

/**
 * Plays a clear, audible notification tone + tactile vibration.
 */
export function playNotificationChime(forcePlay = false, overrideTone?: NotificationToneId): void {
  if (typeof window === 'undefined') return;

  if (forcePlay || isNotificationVibrationEnabled()) {
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate([160, 70, 160]);
      }
      void triggerHaptic('medium');
    } catch {
      // Ignore vibration errors on unsupported devices
    }
  }

  if (!forcePlay && !isNotificationSoundEnabled()) return;

  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const tone = overrideTone || getNotificationTone();

    switch (tone) {
      case 'bell':
        scheduleNote(ctx, 880, 0, 0.38, 0.58, 'triangle');
        scheduleNote(ctx, 1318.51, 0.02, 0.45, 0.32, 'sine');
        break;
      case 'pulse':
        scheduleNote(ctx, 698.46, 0, 0.16, 0.55, 'triangle');
        scheduleNote(ctx, 932.33, 0.15, 0.28, 0.6, 'triangle');
        break;
      case 'alert':
        scheduleNote(ctx, 587.33, 0, 0.14, 0.52, 'triangle');
        scheduleNote(ctx, 783.99, 0.11, 0.16, 0.56, 'triangle');
        scheduleNote(ctx, 1046.5, 0.22, 0.36, 0.62, 'sine');
        break;
      case 'crystal':
      default:
        scheduleNote(ctx, 659.25, 0, 0.24, 0.54, 'triangle');
        scheduleNote(ctx, 987.77, 0.1, 0.42, 0.6, 'sine');
        break;
    }

    setTimeout(() => {
      ctx.close().catch(() => {});
    }, 850);
  } catch {
    // Browser autoplay policy may block audio before first interaction
  }
}
