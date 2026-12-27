import { useRef, useState } from 'react';
import {
  Dimensions,
  FlatList,
  Image,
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
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import { GradientButton } from '../src/components/GradientButton';
import { colors, gradients } from '../src/theme/colors';

const { width: W } = Dimensions.get('window');

const SLIDES = [
  {
    id: 'connect',
    icon: 'people' as const,
    accent: '#a855f7',
    badge: 'SOCIAL NETWORK',
    title: 'Connect with\nAmbitious Minds',
    subtitle:
      'Share updates, join thriving communities, and build lasting connections with creators and professionals across Africa & beyond.',
  },
  {
    id: 'careers',
    icon: 'briefcase' as const,
    accent: '#38bdf8',
    badge: 'CAREERS & JOBS',
    title: 'Discover Roles &\nHire Top Talent',
    subtitle:
      'Browse verified job vacancies with smart match scores, apply in one tap, and manage open roles effortlessly from your phone.',
  },
  {
    id: 'dating',
    icon: 'heart' as const,
    accent: '#f43f5e',
    badge: '18+ DATING',
    title: 'Meaningful\nRelationships',
    subtitle:
      'Swipe verified 18+ profiles by city and state with real safety tools, voice vibe checks, and instant match messaging.',
  },
];

export default function WelcomeScreen() {
  const insets = useSafeAreaInsets();
  const [activeIndex, setActiveIndex] = useState(0);
  const listRef = useRef<FlatList>(null);

  return (
    <View style={[styles.root, { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 24 }]}>
      <LinearGradient colors={['#180d33', '#090d1f', '#040611']} style={StyleSheet.absoluteFill} />

      {/* Top brand bar */}
      <Animated.View entering={FadeInUp.duration(420)} style={styles.brandBar}>
        <Image
          source={require('../assets/logo-mark.png')}
          style={styles.logo}
          resizeMode="cover"
        />
        <Text style={styles.brandName}>
          Rhockstar <Text style={{ color: colors.brandBright }}>Connect</Text>
        </Text>
      </Animated.View>

      {/* Feature Onboarding Carousel */}
      <FlatList
        ref={listRef}
        data={SLIDES}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        keyExtractor={(item) => item.id}
        onMomentumScrollEnd={(e) => {
          const idx = Math.round(e.nativeEvent.contentOffset.x / W);
          if (idx !== activeIndex) {
            void Haptics.selectionAsync();
            setActiveIndex(idx);
          }
        }}
        renderItem={({ item }) => (
          <View style={[styles.slide, { width: W }]}>
            <View style={[styles.iconOrb, { borderColor: `${item.accent}55`, backgroundColor: `${item.accent}1f` }]}>
              <Ionicons name={item.icon} size={46} color={item.accent} />
            </View>

            <View style={[styles.badgePill, { backgroundColor: `${item.accent}22`, borderColor: `${item.accent}44` }]}>
              <Text style={[styles.badgeText, { color: item.accent }]}>{item.badge}</Text>
            </View>

            <Text style={styles.title}>{item.title}</Text>
            <Text style={styles.subtitle}>{item.subtitle}</Text>
          </View>
        )}
      />

      {/* Pagination Dots */}
      <View style={styles.dots}>
        {SLIDES.map((s, idx) => (
          <View
            key={s.id}
            style={[
              styles.dot,
              idx === activeIndex && { width: 26, backgroundColor: s.accent },
            ]}
          />
        ))}
      </View>

      {/* CTA Stack */}
      <Animated.View entering={FadeInDown.delay(180).duration(420)} style={styles.ctaWrap}>
        <GradientButton
          title="Create Account"
          onPress={() => router.push('/(auth)/register')}
          colors={gradients.brand}
          icon={<Ionicons name="sparkles" size={18} color={colors.white} />}
        />

        <Pressable
          style={({ pressed }) => [styles.loginBtn, pressed && { opacity: 0.78, transform: [{ scale: 0.98 }] }]}
          onPress={() => {
            void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            router.push('/(auth)/login');
          }}
        >
          <Text style={styles.loginBtnText}>I already have an account — Sign In</Text>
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
  },
  brandBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 20,
    marginTop: 12,
  },
  logo: {
    width: 38,
    height: 38,
    borderRadius: 11,
  },
  brandName: {
    fontSize: 21,
    fontWeight: '800',
    color: colors.white,
    letterSpacing: -0.4,
  },
  slide: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  iconOrb: {
    width: 112,
    height: 112,
    borderRadius: 36,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
  },
  badgePill: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    marginBottom: 16,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
  },
  title: {
    fontSize: 33,
    lineHeight: 39,
    fontWeight: '900',
    color: colors.white,
    textAlign: 'center',
    letterSpacing: -0.8,
    marginBottom: 14,
  },
  subtitle: {
    fontSize: 15,
    lineHeight: 23,
    color: colors.textMuted,
    textAlign: 'center',
  },
  dots: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 26,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: 'rgba(255,255,255,0.22)',
  },
  ctaWrap: {
    paddingHorizontal: 22,
    gap: 12,
  },
  loginBtn: {
    paddingVertical: 15,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: 'center',
  },
  loginBtnText: {
    color: colors.textSecondary,
    fontSize: 14.5,
    fontWeight: '700',
  },
});
