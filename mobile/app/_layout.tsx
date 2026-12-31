import { useEffect, useRef, useState } from 'react';
import { AppState, Pressable, StyleSheet, Text, View } from 'react-native';
import { Stack, router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import * as Notifications from 'expo-notifications';
import { Ionicons } from '@expo/vector-icons';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { collection, doc, onSnapshot, query, serverTimestamp, updateDoc, where } from 'firebase/firestore';
import { auth, db } from '../src/lib/firebase';
import { useAuthStore, type UserProfile } from '../src/store/useAuthStore';
import { subscribeToNotifications, subscribeToUserChats } from '../src/lib/services';
import {
  registerForPushNotificationsAsync,
  resolveNotificationRoute,
} from '../src/lib/notifications';
import { AnimatedSplash } from '../src/components/AnimatedSplash';
import { AppErrorBoundary } from '../src/components/AppErrorBoundary';
import { AuthRequiredModal } from '../src/components/AuthRequiredModal';
import { InAppNotificationBanner } from '../src/components/InAppNotificationBanner';
import { OfflineBanner } from '../src/components/OfflineBanner';
import { LevelUpModal } from '../src/components/LevelUpModal';
import { OnboardingTourModal, maybeLaunchFirstTimeTour } from '../src/components/OnboardingTourModal';
import { PremiumLockModal } from '../src/components/PremiumLockModal';
import { StardomInfoModal } from '../src/components/StardomInfoModal';
import {
  SubscriptionExpiredModal,
  runSubscriptionLifecycleCheck,
} from '../src/components/SubscriptionExpiredModal';
import { ToastBanner, showToast } from '../src/components/ToastBanner';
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
    setUnreadMessages,
    setUnreadCommunities,
    unreadNotifications,
    unreadMessages,
    logoutState,
    hasHydratedCache,
  } = useAuthStore();
  const [authReady, setAuthReady] = useState(false);
  const [splashDone, setSplashDone] = useState(false);
  const [announcement, setAnnouncement] = useState('');
  const [announcementDismissed, setAnnouncementDismissed] = useState(false);
  const subCheckedUidRef = useRef<string | null>(null);

  useEffect(() => {
    void Notifications.setBadgeCountAsync(
      Math.max(0, (unreadNotifications || 0) + (unreadMessages || 0))
    ).catch(() => {});
  }, [unreadNotifications, unreadMessages]);

  useEffect(() => {
    void SplashScreen.hideAsync().catch(() => {});
    void hydrateCachedProfile();

    const unsubGlobalSettings = onSnapshot(
      doc(db, 'settings', 'global'),
      (snap) => {
        if (snap.exists()) {
          const banner = String(snap.data()?.announcementBanner || '').trim();
          setAnnouncement(banner);
        }
      },
      () => {}
    );

    let unsubProfile: (() => void) | null = null;
    let unsubNotifs: (() => void) | null = null;
    let unsubChats: (() => void) | null = null;
    let unsubComms: (() => void) | null = null;

    const unsubAuth = onAuthStateChanged(auth, (firebaseUser) => {
      unsubProfile?.();
      unsubNotifs?.();
      unsubChats?.();
      unsubComms?.();
      unsubProfile = null;
      unsubNotifs = null;
      unsubChats = null;
      unsubComms = null;

      setUser(firebaseUser);

      if (!firebaseUser) {
        subCheckedUidRef.current = null;
        setProfile(null);
        setUnreadNotifications(0);
        setUnreadMessages(0);
        setUnreadCommunities(0);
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
            const data = { uid: snap.id, ...snap.data() } as UserProfile;
            // Live mid-session ban enforcement
            if (data.isBanned) {
              showToast('Your account has been suspended by an administrator.', 'error');
              void signOut(auth).catch(() => {});
              logoutState();
              router.replace('/(auth)/login');
              return;
            }
            setProfile(data);
            if (subCheckedUidRef.current !== firebaseUser.uid) {
              subCheckedUidRef.current = firebaseUser.uid;
              void runSubscriptionLifecycleCheck(data);
              void maybeLaunchFirstTimeTour(firebaseUser.uid);
            }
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

      unsubChats = subscribeToUserChats(firebaseUser.uid, (threads) => {
        const unread = threads.reduce((acc, t) => {
          if ((t.deletedFor || []).includes(firebaseUser.uid)) return acc;
          return acc + Number(t.unreadCount?.[firebaseUser.uid] || 0);
        }, 0);
        setUnreadMessages(unread);
      });

      unsubComms = onSnapshot(
        query(collection(db, 'communities'), where('members', 'array-contains', firebaseUser.uid)),
        (snap) => {
          let unreadComms = 0;
          snap.docs.forEach((d) => {
            const data = d.data();
            const lastSender = data?.lastSenderId;
            const lastReadMap = (data?.lastReadBy || {}) as Record<string, { toMillis?: () => number } | number>;
            const lastMsgTime = data?.lastMessageTime?.toMillis?.() || 0;
            const rawMyRead = lastReadMap[firebaseUser.uid];
            const myRead =
              typeof rawMyRead === 'number'
                ? rawMyRead
                : rawMyRead?.toMillis?.() || 0;
            if (lastMsgTime > myRead && lastSender && lastSender !== firebaseUser.uid) {
              unreadComms += 1;
            }
          });
          setUnreadCommunities(unreadComms);
        },
        () => {}
      );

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
      unsubGlobalSettings();
      unsubProfile?.();
      unsubNotifs?.();
      unsubChats?.();
      unsubComms?.();
      tapSub.remove();
      appStateSub.remove();
      clearInterval(heartbeat);
    };
  }, []);

  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <AppErrorBoundary>
          <StatusBar style="light" />
          <View style={styles.root}>
            {Boolean(announcement) && !announcementDismissed && (
              <View style={styles.announceBar}>
                <Ionicons name="megaphone" size={14} color={colors.amber} />
                <Text style={styles.announceTxt} numberOfLines={2}>
                  {announcement}
                </Text>
                <Pressable onPress={() => setAnnouncementDismissed(true)} hitSlop={8}>
                  <Ionicons name="close" size={16} color={colors.textMuted} />
                </Pressable>
              </View>
            )}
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
              <Stack.Screen name="delete-account" options={{ animation: 'slide_from_right' }} />
              <Stack.Screen name="premium" options={{ animation: 'slide_from_bottom' }} />
              <Stack.Screen name="jobs-post" options={{ animation: 'slide_from_bottom' }} />
              <Stack.Screen name="employer/ats" options={{ animation: 'slide_from_right' }} />
              <Stack.Screen name="company/[username]" options={{ animation: 'slide_from_right' }} />
            </Stack>

            <OfflineBanner />
            <InAppNotificationBanner />
            <ToastBanner />
            <AuthRequiredModal />
            <PremiumLockModal />
            <SubscriptionExpiredModal />
            <OnboardingTourModal />
            <LevelUpModal />
            <StardomInfoModal />

            {!splashDone && (
              <AnimatedSplash
                ready={hasHydratedCache && authReady}
                onFinish={() => setSplashDone(true)}
              />
            )}
          </View>
        </AppErrorBoundary>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  announceBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingTop: 38,
    paddingBottom: 8,
    paddingHorizontal: 14,
    backgroundColor: 'rgba(245,158,11,0.16)',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(245,158,11,0.35)',
  },
  announceTxt: {
    flex: 1,
    color: colors.white,
    fontSize: 12,
    fontWeight: '700',
  },
});
