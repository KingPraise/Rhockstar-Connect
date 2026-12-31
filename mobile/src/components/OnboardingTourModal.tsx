import { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { create } from 'zustand';
import { colors } from '../theme/colors';

const TOUR_STORAGE_KEY = 'rhockstar_onboarding_tour_done_v1';

interface TourStep {
  icon: keyof typeof Ionicons.glyphMap;
  accent: string;
  badge: string;
  title: string;
  body: string;
}

const STEPS: TourStep[] = [
  {
    icon: 'sparkles',
    accent: '#a855f7',
    badge: 'STEP 1 OF 7',
    title: 'Welcome to Rhockstar Connect',
    body: 'Your all-in-one network for social updates, thriving communities, career growth, and verified 18+ relationships.',
  },
  {
    icon: 'home',
    accent: '#c084fc',
    badge: 'STEP 2 OF 7',
    title: 'Smart Social Feed & Communities',
    body: 'Share photos, 5-minute videos, documents, and polls. Tap topic chips at the top of your feed to jump straight into active communities.',
  },
  {
    icon: 'add-circle',
    accent: '#38bdf8',
    badge: 'STEP 3 OF 7',
    title: 'Quick Create (+)',
    body: 'Tap the + icon in the top header anytime to publish a post, upload & edit photos, launch a poll, create a community, or run a sponsored ad.',
  },
  {
    icon: 'briefcase',
    accent: '#06b6d4',
    badge: 'STEP 4 OF 7',
    title: 'Jobs & Smart Match Scores',
    body: 'Browse curated roles matched to your skills, attach your CV in one tap, and track every application from Pending to Hired.',
  },
  {
    icon: 'heart',
    accent: '#f43f5e',
    badge: 'STEP 5 OF 7',
    title: 'Verified 18+ Dating',
    body: 'Switch between Grid and Swipe modes, listen to 15-second voice Vibe Checks, filter by State & City, and message mutual matches instantly.',
  },
  {
    icon: 'chatbubbles',
    accent: '#10b981',
    badge: 'STEP 6 OF 7',
    title: 'Real-Time DMs & Voice Notes',
    body: 'Send voice notes, photos, reactions, and documents with read receipts, swipe-to-archive, and community group channels.',
  },
  {
    icon: 'trophy',
    accent: '#f59e0b',
    badge: 'STEP 7 OF 7',
    title: 'Stardom XP, Streaks & Referrals',
    body: 'Earn XP daily to climb Stardom ranks, invite friends to unlock free Pro rewards, and ask the floating Rhockstar AI assistant for help anytime!',
  },
];

interface TourStore {
  visible: boolean;
  startTour: () => void;
  closeTour: () => void;
}

export const useOnboardingTourStore = create<TourStore>((set) => ({
  visible: false,
  startTour: () => set({ visible: true }),
  closeTour: () => {
    void AsyncStorage.setItem(TOUR_STORAGE_KEY, '1');
    set({ visible: false });
  },
}));

export async function maybeLaunchFirstTimeTour(uid: string) {
  try {
    const key = `${TOUR_STORAGE_KEY}_${uid}`;
    const done = await AsyncStorage.getItem(key);
    if (!done) {
      await AsyncStorage.setItem(key, '1');
      useOnboardingTourStore.getState().startTour();
    }
  } catch {
    // ignore storage errors
  }
}

export function OnboardingTourModal() {
  const { visible, closeTour } = useOnboardingTourStore();
  const [stepIdx, setStepIdx] = useState(0);

  useEffect(() => {
    if (visible) setStepIdx(0);
  }, [visible]);

  if (!visible) return null;
  const step = STEPS[stepIdx];
  const isLast = stepIdx === STEPS.length - 1;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={closeTour}>
      <View style={styles.backdrop}>
        <View style={[styles.card, { borderColor: `${step.accent}55` }]}>
          <View style={styles.topBar}>
            <Text style={[styles.badge, { color: step.accent }]}>{step.badge}</Text>
            <Pressable onPress={closeTour} hitSlop={10}>
              <Text style={styles.skip}>Skip Tour</Text>
            </Pressable>
          </View>

          <View style={[styles.iconCircle, { backgroundColor: `${step.accent}24` }]}>
            <Ionicons name={step.icon} size={32} color={step.accent} />
          </View>

          <Text style={styles.title}>{step.title}</Text>
          <Text style={styles.body}>{step.body}</Text>

          <View style={styles.dots}>
            {STEPS.map((_, idx) => (
              <View
                key={idx}
                style={[
                  styles.dot,
                  idx === stepIdx && { width: 22, backgroundColor: step.accent },
                ]}
              />
            ))}
          </View>

          <View style={styles.actions}>
            {stepIdx > 0 ? (
              <Pressable style={styles.backBtn} onPress={() => setStepIdx((i) => i - 1)}>
                <Text style={styles.backTxt}>Back</Text>
              </Pressable>
            ) : (
              <View style={{ flex: 1 }} />
            )}

            <Pressable
              style={[styles.nextBtn, { backgroundColor: step.accent }]}
              onPress={() => {
                if (isLast) closeTour();
                else setStepIdx((i) => i + 1);
              }}
            >
              <Text style={styles.nextTxt}>{isLast ? "Let's Go!" : 'Next'}</Text>
              <Ionicons
                name={isLast ? 'checkmark' : 'arrow-forward'}
                size={17}
                color={colors.white}
              />
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(2,6,23,0.86)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 22,
  },
  card: {
    width: '100%',
    maxWidth: 370,
    backgroundColor: colors.surface,
    borderRadius: 26,
    padding: 22,
    borderWidth: 1.5,
    alignItems: 'center',
    gap: 12,
  },
  topBar: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  badge: { fontSize: 11, fontWeight: '900', letterSpacing: 1 },
  skip: { color: colors.textMuted, fontSize: 12.5, fontWeight: '700' },
  iconCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 4,
  },
  title: { color: colors.white, fontSize: 20, fontWeight: '900', textAlign: 'center' },
  body: { color: colors.textSecondary, fontSize: 14, lineHeight: 21, textAlign: 'center' },
  dots: { flexDirection: 'row', gap: 6, marginVertical: 4 },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: 'rgba(255,255,255,0.2)',
  },
  actions: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 4,
  },
  backBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 14,
    backgroundColor: colors.input,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
  },
  backTxt: { color: colors.textSecondary, fontSize: 14, fontWeight: '700' },
  nextBtn: {
    flex: 1.5,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 13,
    borderRadius: 14,
  },
  nextTxt: { color: colors.white, fontSize: 14.5, fontWeight: '800' },
});
