import { Capacitor } from '@capacitor/core';
import { doc, updateDoc, arrayUnion } from 'firebase/firestore';
import { db } from '@/lib/firebase';

export function isNativeMobile(): boolean {
  try {
    return typeof window !== 'undefined' && Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

export async function triggerHaptic(style: 'light' | 'medium' | 'heavy' = 'light'): Promise<void> {
  if (!isNativeMobile()) return;
  try {
    const { Haptics, ImpactStyle } = await import('@capacitor/haptics');
    const map = {
      light: ImpactStyle.Light,
      medium: ImpactStyle.Medium,
      heavy: ImpactStyle.Heavy,
    };
    await Haptics.impact({ style: map[style] });
  } catch {
    // Ignore haptic failures on unsupported devices
  }
}

export async function nativeShare(params: {
  title: string;
  text?: string;
  url: string;
}): Promise<boolean> {
  if (isNativeMobile()) {
    try {
      const { Share } = await import('@capacitor/share');
      await Share.share({
        title: params.title,
        text: params.text,
        url: params.url,
        dialogTitle: params.title,
      });
      return true;
    } catch {
      return false;
    }
  }

  if (typeof navigator !== 'undefined' && navigator.share) {
    try {
      await navigator.share({
        title: params.title,
        text: params.text,
        url: params.url,
      });
      return true;
    } catch {
      return false;
    }
  }

  return false;
}

let pushListenersInitialized = false;

export async function registerNativePush(
  userId: string,
  onNavigate?: (path: string) => void
): Promise<boolean> {
  if (!isNativeMobile() || !userId) return false;

  // Native Android FCM is enabled now that google-services.json is bundled; allow explicit opt-out via env
  if (
    Capacitor.getPlatform() === 'android' &&
    process.env.NEXT_PUBLIC_NATIVE_PUSH_ENABLED === 'false'
  ) {
    return false;
  }

  try {
    const { PushNotifications } = await import('@capacitor/push-notifications');

    let permStatus = await PushNotifications.checkPermissions();
    if (permStatus.receive === 'prompt') {
      permStatus = await PushNotifications.requestPermissions();
    }
    if (permStatus.receive !== 'granted') {
      return false;
    }

    if (!pushListenersInitialized) {
      pushListenersInitialized = true;

      await PushNotifications.addListener('registration', async (token) => {
        if (!token?.value) return;
        try {
          await updateDoc(doc(db, 'users', userId), {
            fcmTokens: arrayUnion(token.value),
          });
        } catch (err) {
          console.warn('Failed to save native push token:', err);
        }
      });

      await PushNotifications.addListener('registrationError', (err) => {
        console.warn('Native push registration error:', err);
      });

      await PushNotifications.addListener('pushNotificationActionPerformed', (action) => {
        const rawUrl =
          action?.notification?.data?.url ||
          action?.notification?.data?.link;
        if (typeof rawUrl === 'string' && rawUrl.trim()) {
          const normalized = rawUrl.replace(/^https?:\/\/(www\.)?rhockstarconnect\.com/i, '') || '/notifications';
          if (onNavigate) {
            onNavigate(normalized);
          } else if (typeof window !== 'undefined') {
            window.location.href = normalized;
          }
        }
      });
    }

    await PushNotifications.register();
    return true;
  } catch (err) {
    console.warn('Native push setup failed:', err);
    return false;
  }
}
