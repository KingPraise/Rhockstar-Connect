import { useEffect, useRef, useState } from 'react';
import {
  Dimensions,
  FlatList,
  Image,
  type ImageSourcePropType,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import Animated, {
  Easing,
  FadeInDown,
  FadeInUp,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { GradientButton } from '../src/components/GradientButton';
import { fetchPublicStats, type PublicPlatformStats } from '../src/lib/api';
import { useAuthStore } from '../src/store/useAuthStore';
import { colors, gradients } from '../src/theme/colors';

const { width: W } = Dimensions.get('window');

interface SlideItem {
  id: string;
  image: ImageSourcePropType;
  accent: string;
  badge: string;
  title: string;
  subtitle: string;
}

const SLIDES: SlideItem[] = [
  {
    id: 'connect',
    image: require('../assets/onboarding-connect.png'),
    accent: '#a855f7',
    badge: 'SOCIAL NETWORK',
    title: 'Connect with\nAmbitious Minds',
    subtitle:
      'Share updates, join thriving communities, and build lasting connections with creators and professionals across Africa & beyond.',
  },
  {
    id: 'careers',
    image: require('../assets/onboarding-careers.png'),
    accent: '#38bdf8',
    badge: 'CAREERS & JOBS',
    title: 'Discover Roles &\nHire Top Talent',
    subtitle:
      'Browse verified job vacancies with smart match scores, apply in one tap, and manage open roles effortlessly from your phone.',
  },
  {
    id: 'dating',
    image: require('../assets/onboarding-dating.png'),
    accent: '#f43f5e',
    badge: '18+ DATING',
    title: 'Meaningful\nRelationships',
    subtitle:
      'Meet verified 18+ profiles by city and state with real safety tools, voice vibe checks, and instant match messaging.',
  },
];

export default function WelcomeScreen() {
  const insets = useSafeAreaInsets();
  const { setGuest } = useAuthStore();
  const [activeIndex, setActiveIndex] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [stats, setStats] = useState<PublicPlatformStats | null>(null);
  const listRef = useRef<FlatList<SlideItem>>(null);
  const activeRef = useRef(0);

  useEffect(() => {
    void fetchPublicStats().then((s) => {
      if (s) setStats(s);
    });
  }, []);

  const orb1Y = useSharedValue(0);
  const orb2X = useSharedValue(0);
  const heroFloat = useSharedValue(0);

  useEffect(() => {
    activeRef.current = activeIndex;
  }, [activeIndex]);

  useEffect(() => {
    orb1Y.value = withRepeat(
      withSequence(
        withTiming(-22, { duration: 3600, easing: Easing.inOut(Easing.ease) }),
        withTiming(22, { duration: 3600, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      true
    );
    orb2X.value = withRepeat(
      withSequence(
        withTiming(26, { duration: 4200, easing: Easing.inOut(Easing.ease) }),
        withTiming(-20, { duration: 4200, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      true
    );
    heroFloat.value = withRepeat(
      withSequence(
        withTiming(-8, { duration: 2400, easing: Easing.inOut(Easing.ease) }),
        withTiming(6, { duration: 2400, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      true
    );
  }, []);

  // Auto-advance carousel every 3.6 seconds; pauses while user drags
  useEffect(() => {
    if (isDragging) return;
    const timer = setInterval(() => {
      const next = (activeRef.current + 1) % SLIDES.length;
      listRef.current?.scrollToIndex({ index: next, animated: true });
      setActiveIndex(next);
    }, 3600);
    return () => clearInterval(timer);
  }, [isDragging]);

  const orb1Style = useAnimatedStyle(() => ({
    transform: [{ translateY: orb1Y.value }],
  }));
  const orb2Style = useAnimatedStyle(() => ({
    transform: [{ translateX: orb2X.value }],
  }));
  const heroFloatStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: heroFloat.value }],
  }));

  const currentAccent = SLIDES[activeIndex]?.accent || colors.brandBright;

  return (
    <View style={[styles.root, { paddingTop: insets.top + 14, paddingBottom: insets.bottom + 22 }]}>
      <LinearGradient colors={['#160b32', '#080c1e', '#040611']} style={StyleSheet.absoluteFill} />

      {/* Dynamic Ambient Floating Glows */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.ambientOrb1,
          { backgroundColor: `${currentAccent}2e` },
          orb1Style,
        ]}
      />
      <Animated.View pointerEvents="none" style={[styles.ambientOrb2, orb2Style]} />

      {/* Top brand bar */}
      <Animated.View entering={FadeInUp.springify().damping(15)} style={styles.brandBar}>
        <Image
          source={require('../assets/logo-mark.png')}
          style={styles.logo}
          resizeMode="cover"
        />
        <Text style={styles.brandName}>
          Rhockstar <Text style={{ color: colors.brandBright }}>Connect</Text>
        </Text>
      </Animated.View>

      {stats && (stats.totalMembers || stats.totalCommunities || stats.totalJobs) ? (
        <View style={styles.statsBar}>
          {stats.totalMembers ? (
            <Text style={styles.statTxt}>
              <Text style={styles.statNum}>{stats.totalMembers.toLocaleString()}</Text> Members
            </Text>
          ) : null}
          {stats.totalCommunities ? (
            <Text style={styles.statTxt}>
              • <Text style={styles.statNum}>{stats.totalCommunities}</Text> Communities
            </Text>
          ) : null}
          {stats.totalJobs ? (
            <Text style={styles.statTxt}>
              • <Text style={styles.statNum}>{stats.totalJobs}</Text> Live Jobs
            </Text>
          ) : null}
        </View>
      ) : null}

      {/* Auto-Scrolling Feature Carousel with Rich Artwork */}
      <FlatList
        ref={listRef}
        data={SLIDES}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        keyExtractor={(item) => item.id}
        getItemLayout={(_, index) => ({ length: W, offset: W * index, index })}
        onScrollBeginDrag={() => setIsDragging(true)}
        onScrollEndDrag={() => setIsDragging(false)}
        onMomentumScrollEnd={(e) => {
          const idx = Math.round(e.nativeEvent.contentOffset.x / W);
          if (idx !== activeIndex && idx >= 0 && idx < SLIDES.length) {
            void Haptics.selectionAsync();
            setActiveIndex(idx);
          }
          setIsDragging(false);
        }}
        renderItem={({ item }) => (
          <View style={[styles.slide, { width: W }]}>
            <Animated.View
              style={[
                styles.heroFrame,
                { borderColor: `${item.accent}55`, shadowColor: item.accent },
                heroFloatStyle,
              ]}
            >
              <Image
                source={item.image}
                style={styles.heroImg}
                resizeMode="cover"
              />
            </Animated.View>

            <View
              style={[
                styles.badgePill,
                { backgroundColor: `${item.accent}22`, borderColor: `${item.accent}4a` },
              ]}
            >
              <View style={[styles.badgeDot, { backgroundColor: item.accent }]} />
              <Text style={[styles.badgeText, { color: item.accent }]}>{item.badge}</Text>
            </View>

            <Text style={styles.title}>{item.title}</Text>
            <Text style={styles.subtitle}>{item.subtitle}</Text>
          </View>
        )}
      />

      {/* Interactive Pagination Pills */}
      <View style={styles.dots}>
        {SLIDES.map((s, idx) => (
          <Pressable
            key={s.id}
            hitSlop={10}
            onPress={() => {
              void Haptics.selectionAsync();
              listRef.current?.scrollToIndex({ index: idx, animated: true });
              setActiveIndex(idx);
            }}
            style={[
              styles.dot,
              idx === activeIndex && { width: 30, backgroundColor: s.accent },
            ]}
          />
        ))}
      </View>

      {/* CTA Stack */}
      <Animated.View entering={FadeInDown.delay(160).springify().damping(15)} style={styles.ctaWrap}>
        <GradientButton
          title="Create Account"
          onPress={() => router.push('/(auth)/register')}
          colors={gradients.brand}
          icon={<Ionicons name="person-add-outline" size={18} color={colors.white} />}
        />

        <Pressable
          style={({ pressed }) => [
            styles.loginBtn,
            pressed && { opacity: 0.78, transform: [{ scale: 0.98 }] },
          ]}
          onPress={() => {
            void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            router.push('/(auth)/login');
          }}
        >
          <Ionicons name="log-in-outline" size={17} color={colors.textSecondary} />
          <Text style={styles.loginBtnText}>I already have an account — Sign In</Text>
        </Pressable>

        <Pressable
          style={{ alignItems: 'center', paddingVertical: 4 }}
          onPress={() => {
            void Haptics.selectionAsync();
            setGuest(true);
            router.replace('/(tabs)/feed');
          }}
        >
          <Text style={{ color: colors.textMuted, fontSize: 13, fontWeight: '700' }}>
            Explore Feed & Jobs as Guest →
          </Text>
        </Pressable>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.bg,
    justifyContent: 'space-between',
    overflow: 'hidden',
  },
  ambientOrb1: {
    position: 'absolute',
    top: 70,
    left: -60,
    width: 240,
    height: 240,
    borderRadius: 120,
  },
  ambientOrb2: {
    position: 'absolute',
    bottom: 140,
    right: -70,
    width: 220,
    height: 220,
    borderRadius: 110,
    backgroundColor: 'rgba(56,189,248,0.16)',
  },
  brandBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 20,
    marginTop: 8,
  },
  logo: {
    width: 36,
    height: 36,
    borderRadius: 10,
  },
  brandName: {
    fontSize: 20,
    fontWeight: '900',
    color: colors.white,
    letterSpacing: -0.4,
  },
  statsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    alignSelf: 'center',
    marginTop: 6,
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: colors.border,
  },
  statTxt: { color: colors.textMuted, fontSize: 11.5, fontWeight: '600' },
  statNum: { color: colors.brandBright, fontWeight: '800' },
  slide: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 22,
  },
  heroFrame: {
    width: W - 44,
    height: Math.min(258, Math.round((W - 44) * 0.72)),
    borderRadius: 28,
    overflow: 'hidden',
    borderWidth: 1.5,
    marginBottom: 22,
    backgroundColor: '#0b1124',
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.42,
    shadowRadius: 24,
    elevation: 14,
  },
  heroImg: {
    width: '100%',
    height: '100%',
  },
  badgePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 13,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    marginBottom: 12,
  },
  badgeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  badgeText: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 1,
  },
  title: {
    fontSize: 29,
    lineHeight: 34,
    fontWeight: '900',
    color: colors.white,
    textAlign: 'center',
    letterSpacing: -0.7,
    marginBottom: 10,
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 21,
    color: colors.textMuted,
    textAlign: 'center',
    paddingHorizontal: 8,
  },
  dots: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    marginBottom: 20,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: 'rgba(255,255,255,0.22)',
  },
  ctaWrap: {
    paddingHorizontal: 22,
    gap: 11,
  },
  loginBtn: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: 'center',
  },
  loginBtnText: {
    color: colors.textSecondary,
    fontSize: 14,
    fontWeight: '700',
  },
});
