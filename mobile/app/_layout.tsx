import { useEffect, useState } from 'react';
import { AppState, StyleSheet, View } from 'react-native';
import { Stack, router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import * as Notifications from 'expo-notifications';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { onAuthStateChanged } from 'firebase/auth';
import { doc, onSnapshot, serverTimestamp, updateDoc } from 'firebase/firestore';
import { auth, db } from '../src/lib/firebase';
import { useAuthStore, type UserProfile } from '../src/store/useAuthStore';
import { subscribeToNotifications } from '../src/lib/services';
import {
  registerForPushNotificationsAsync,
  resolveNotificationRoute,
} from '../src/lib/notifications';
import { AnimatedSplash } from '../src/components/AnimatedSplash';
import { InAppNotificationBanner } from '../src/components/InAppNotificationBanner';
import { OfflineBanner } from '../src/components/OfflineBanner';
import { LevelUpModal } from '../src/components/LevelUpModal';
import { StardomInfoModal } from '../src/components/StardomInfoModal';
import { checkDailyStreak } from '../src/lib/gamification';
import { colors } from '../src/theme/colors';

void SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const {
    setUser,
    setProfile,
    setLoading,
    hydrateCachedProfile,
    setUnreadNotifications,
    hasHydratedCache,
  } = useAuthStore();
  const [authReady, setAuthReady] = useState(false);
  const [splashDone, setSplashDone] = useState(false);

  useEffect(() => {
    void SplashScreen.hideAsync().catch(() => {});
    void hydrateCachedProfile();

    let unsubProfile: (() => void) | null = null;
    let unsubNotifs: (() => void) | null = null;

    const unsubAuth = onAuthStateChanged(auth, (firebaseUser) => {
      unsubProfile?.();
      unsubNotifs?.();
      unsubProfile = null;
      unsubNotifs = null;

      setUser(firebaseUser);

      if (!firebaseUser) {
        setProfile(null);
        setUnreadNotifications(0);
        setLoading(false);
        setAuthReady(true);
        return;
      }

      // Register native FCM/APNs push token & high-importance Android channel
      void registerForPushNotificationsAsync(firebaseUser.uid);

      // Listen to live user profile (never overwrite on cache miss!)
      unsubProfile = onSnapshot(
        doc(db, 'users', firebaseUser.uid),
        (snap) => {
          if (snap.exists()) {
            setProfile(snap.data() as UserProfile);
          }
          setLoading(false);
          setAuthReady(true);
        },
        () => {
          setLoading(false);
          setAuthReady(true);
        }
      );

      unsubNotifs = subscribeToNotifications(firebaseUser.uid, (items) => {
        setUnreadNotifications(items.filter((n) => !n.read).length);
      });

      // Mark user online immediately on auth active & check daily streak
      void updateDoc(doc(db, 'users', firebaseUser.uid), {
        isOnline: true,
        lastSeen: serverTimestamp(),
      }).catch(() => {});
      void checkDailyStreak(firebaseUser.uid);
    });

    // Real AppState presence heartbeat (fixes stale false online status!)
    const appStateSub = AppState.addEventListener('change', (nextState) => {
      const uid = auth.currentUser?.uid;
      if (!uid) return;
      void updateDoc(doc(db, 'users', uid), {
        isOnline: nextState === 'active',
        lastSeen: serverTimestamp(),
      }).catch(() => {});
    });

    const heartbeat = setInterval(() => {
      const uid = auth.currentUser?.uid;
      if (uid && AppState.currentState === 'active') {
        void updateDoc(doc(db, 'users', uid), {
          isOnline: true,
          lastSeen: serverTimestamp(),
        }).catch(() => {});
      }
    }, 60 * 1000);

    // Notification tap deep-linking (warm & cold start)
    const tapSub = Notifications.addNotificationResponseReceivedListener((response) => {
      const data = response.notification.request.content.data as Record<string, unknown>;
      const target = resolveNotificationRoute(data);
      router.push(target as never);
    });

    void Notifications.getLastNotificationResponseAsync().then((response) => {
      if (response) {
        const data = response.notification.request.content.data as Record<string, unknown>;
        const target = resolveNotificationRoute(data);
        setTimeout(() => router.push(target as never), 600);
      }
    });

    return () => {
      unsubAuth();
      unsubProfile?.();
      unsubNotifs?.();
      tapSub.remove();
      appStateSub.remove();
      clearInterval(heartbeat);
    };
  }, []);

  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <StatusBar style="light" />
        <View style={styles.root}>
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: colors.bg },
              animation: 'slide_from_right',
              animationDuration: 240,
            }}
          >
            <Stack.Screen name="index" options={{ animation: 'fade' }} />
            <Stack.Screen name="welcome" options={{ animation: 'fade' }} />
            <Stack.Screen name="(auth)" options={{ animation: 'slide_from_right' }} />
            <Stack.Screen name="(tabs)" options={{ animation: 'fade' }} />
            <Stack.Screen
              name="composer"
              options={{ presentation: 'modal', animation: 'slide_from_bottom' }}
            />
            <Stack.Screen name="post/[id]" options={{ animation: 'slide_from_right' }} />
            <Stack.Screen name="chat/[id]" options={{ animation: 'slide_from_right' }} />
            <Stack.Screen name="community/[id]" options={{ animation: 'slide_from_right' }} />
            <Stack.Screen name="user/[uid]" options={{ animation: 'slide_from_right' }} />
            <Stack.Screen name="notifications" options={{ animation: 'slide_from_right' }} />
            <Stack.Screen name="search" options={{ animation: 'fade' }} />
            <Stack.Screen name="network" options={{ animation: 'slide_from_right' }} />
            <Stack.Screen name="settings" options={{ animation: 'slide_from_right' }} />
            <Stack.Screen name="dating-setup" options={{ animation: 'slide_from_bottom' }} />
            <Stack.Screen name="edit-profile" options={{ animation: 'slide_from_bottom' }} />
            <Stack.Screen name="employer/index" options={{ animation: 'slide_from_right' }} />
            <Stack.Screen name="employer/[jobId]" options={{ animation: 'slide_from_right' }} />
            <Stack.Screen name="employer-ads" options={{ animation: 'slide_from_right' }} />
            <Stack.Screen name="referrals" options={{ animation: 'slide_from_right' }} />
            <Stack.Screen name="insights" options={{ animation: 'slide_from_right' }} />
            <Stack.Screen name="companies" options={{ animation: 'slide_from_right' }} />
            <Stack.Screen name="resources" options={{ animation: 'slide_from_right' }} />
            <Stack.Screen name="admin" options={{ animation: 'slide_from_right' }} />
            <Stack.Screen name="privacy" options={{ animation: 'slide_from_right' }} />
            <Stack.Screen name="terms" options={{ animation: 'slide_from_right' }} />
            <Stack.Screen name="company/[username]" options={{ animation: 'slide_from_right' }} />
          </Stack>

          <OfflineBanner />
          <InAppNotificationBanner />
          <LevelUpModal />
          <StardomInfoModal />

          {!splashDone && (
            <AnimatedSplash
              ready={hasHydratedCache && authReady}
              onFinish={() => setSplashDone(true)}
            />
          )}
        </View>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.bg,
  },
});
