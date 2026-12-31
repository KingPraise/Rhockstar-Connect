import { Platform, Vibration } from 'react-native';
import * as Device from 'expo-device';
import * as Haptics from 'expo-haptics';
import * as Notifications from 'expo-notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { arrayUnion, doc, updateDoc } from 'firebase/firestore';
import { db } from './firebase';

export const ALERT_CHANNEL_ID = 'rhockstar_alerts';
const SOUND_PREF_KEY = 'rhockstar_sound_enabled';
const VIBRATION_PREF_KEY = 'rhockstar_vibration_enabled';
const TONE_PREF_KEY = 'rhockstar_sound_tone';

export type ToneOption = 'crystal' | 'bell' | 'pulse' | 'alert';

Notifications.setNotificationHandler({
  handleNotification: async () => {
    const soundOn = (await AsyncStorage.getItem(SOUND_PREF_KEY)) !== 'false';
    return {
      shouldShowAlert: true,
      shouldPlaySound: soundOn,
      shouldSetBadge: true,
      shouldShowBanner: true,
      shouldShowList: true,
    };
  },
});

export async function getNotificationPrefs() {
  const [sound, vibrate, tone] = await Promise.all([
    AsyncStorage.getItem(SOUND_PREF_KEY),
    AsyncStorage.getItem(VIBRATION_PREF_KEY),
    AsyncStorage.getItem(TONE_PREF_KEY),
  ]);
  return {
    soundEnabled: sound !== 'false',
    vibrationEnabled: vibrate !== 'false',
    tone: (tone as ToneOption) || 'crystal',
  };
}

export async function setNotificationPrefs(prefs: {
  soundEnabled?: boolean;
  vibrationEnabled?: boolean;
  tone?: ToneOption;
}) {
  if (prefs.soundEnabled !== undefined) {
    await AsyncStorage.setItem(SOUND_PREF_KEY, prefs.soundEnabled ? 'true' : 'false');
  }
  if (prefs.vibrationEnabled !== undefined) {
    await AsyncStorage.setItem(VIBRATION_PREF_KEY, prefs.vibrationEnabled ? 'true' : 'false');
  }
  if (prefs.tone !== undefined) {
    await AsyncStorage.setItem(TONE_PREF_KEY, prefs.tone);
  }
}

export async function registerForPushNotificationsAsync(userId: string): Promise<string | null> {
  if (!userId) return null;

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(ALERT_CHANNEL_ID, {
      name: 'Rhockstar Connect Alerts',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 220, 100, 220],
      lightColor: '#a855f7',
      sound: 'default',
      enableVibrate: true,
      enableLights: true,
      showBadge: true,
    });
  }

  if (!Device.isDevice) {
    return null;
  }

  try {
    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;
    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }
    if (finalStatus !== 'granted') {
      return null;
    }

    // Use native device FCM/APNs token so our existing Firebase Admin /api/notify delivers closed-app pushes directly!
    const devicePushToken = await Notifications.getDevicePushTokenAsync();
    const token = typeof devicePushToken.data === 'string' ? devicePushToken.data : null;

    if (token) {
      await updateDoc(doc(db, 'users', userId), {
        fcmTokens: arrayUnion(token),
      }).catch(() => {});
    }

    return token;
  } catch {
    return null;
  }
}

export async function previewToneChime(tone: ToneOption) {
  // Distinct native haptic/vibration cadence + immediate local notification chime preview
  if (tone === 'crystal') {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  } else if (tone === 'bell') {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    setTimeout(() => void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light), 140);
  } else if (tone === 'pulse') {
    Vibration.vibrate([0, 90, 70, 90]);
  } else {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
  }

  await Notifications.scheduleNotificationAsync({
    content: {
      title: 'Rhockstar Chime Preview',
      body: `Active tone: ${tone.toUpperCase()}`,
      sound: true,
    },
    trigger: null,
  }).catch(() => {});
}

export function resolveNotificationRoute(data: Record<string, unknown> | undefined | null): string {
  if (!data) return '/notifications';
  const raw = String(data.url || data.link || '').trim();
  if (!raw) return '/notifications';

  const normalized = raw.replace(/^https?:\/\/(www\.)?rhockstarconnect\.com/i, '');
  if (normalized.includes('postId=')) {
    const match = normalized.match(/postId=([^&#]+)/);
    if (match?.[1]) return `/post/${decodeURIComponent(match[1])}`;
  }
  if (normalized.includes('/messages')) {
    const match = normalized.match(/chatId=([^&#]+)/);
    if (match?.[1]) return `/chat/${decodeURIComponent(match[1])}`;
    return '/(tabs)/messages';
  }
  if (normalized.includes('/profile') && normalized.includes('uid=')) {
    const match = normalized.match(/uid=([^&#]+)/);
    if (match?.[1]) return `/user/${decodeURIComponent(match[1])}`;
  }
  if (normalized.includes('/user/')) {
    const match = normalized.match(/\/user\/([^/?#]+)/);
    if (match?.[1]) return `/user/${decodeURIComponent(match[1])}`;
  }
  if (normalized.includes('/company/')) {
    const match = normalized.match(/\/company\/([^/?#]+)/);
    if (match?.[1]) return `/company/${decodeURIComponent(match[1])}`;
  }
  if (normalized.includes('/network')) {
    const qIdx = normalized.indexOf('?');
    return qIdx >= 0 ? `/network${normalized.slice(qIdx)}` : '/network';
  }
  if (normalized.includes('/premium')) return '/premium';
  if (normalized.includes('/referrals')) return '/referrals';
  if (normalized.includes('/insights')) return '/insights';
  if (normalized.includes('/dating')) return '/(tabs)/dating';
  if (normalized.includes('/jobs')) {
    const qIdx = normalized.indexOf('?');
    return qIdx >= 0 ? `/(tabs)/jobs${normalized.slice(qIdx)}` : '/(tabs)/jobs';
  }
  if (normalized.includes('/feed')) return '/(tabs)/feed';
  return '/notifications';
}
