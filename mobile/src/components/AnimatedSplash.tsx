import { useEffect } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { colors, gradients } from '../theme/colors';

interface AnimatedSplashProps {
  ready: boolean;
  onFinish: () => void;
}

export function AnimatedSplash({ ready, onFinish }: AnimatedSplashProps) {
  const containerOpacity = useSharedValue(1);
  const logoScale = useSharedValue(0.62);
  const logoOpacity = useSharedValue(0);
  const glowScale = useSharedValue(0.85);
  const glowOpacity = useSharedValue(0.25);
  const ringRotate = useSharedValue(0);
  const textOpacity = useSharedValue(0);
  const textTranslateY = useSharedValue(18);
  const taglineOpacity = useSharedValue(0);

  useEffect(() => {
    logoOpacity.value = withTiming(1, { duration: 480, easing: Easing.out(Easing.cubic) });
    logoScale.value = withSpring(1, { damping: 12, stiffness: 120 });

    glowScale.value = withRepeat(
      withSequence(
        withTiming(1.28, { duration: 1100, easing: Easing.inOut(Easing.ease) }),
        withTiming(0.92, { duration: 1100, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      true
    );
    glowOpacity.value = withRepeat(
      withSequence(
        withTiming(0.65, { duration: 1100 }),
        withTiming(0.28, { duration: 1100 })
      ),
      -1,
      true
    );

    ringRotate.value = withRepeat(
      withTiming(360, { duration: 3600, easing: Easing.linear }),
      -1,
      false
    );

    textOpacity.value = withDelay(260, withTiming(1, { duration: 480 }));
    textTranslateY.value = withDelay(260, withSpring(0, { damping: 15, stiffness: 140 }));
    taglineOpacity.value = withDelay(520, withTiming(1, { duration: 500 }));
  }, []);

  useEffect(() => {
    if (!ready) return;
    const timer = setTimeout(() => {
      logoScale.value = withTiming(1.12, { duration: 320, easing: Easing.in(Easing.cubic) });
      containerOpacity.value = withTiming(0, { duration: 380 }, (finished) => {
        if (finished) runOnJS(onFinish)();
      });
    }, 1150);
    return () => clearTimeout(timer);
  }, [ready, onFinish]);

  const containerStyle = useAnimatedStyle(() => ({
    opacity: containerOpacity.value,
  }));

  const logoStyle = useAnimatedStyle(() => ({
    opacity: logoOpacity.value,
    transform: [{ scale: logoScale.value }],
  }));

  const glowStyle = useAnimatedStyle(() => ({
    opacity: glowOpacity.value,
    transform: [{ scale: glowScale.value }],
  }));

  const ringStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${ringRotate.value}deg` }],
  }));

  const titleStyle = useAnimatedStyle(() => ({
    opacity: textOpacity.value,
    transform: [{ translateY: textTranslateY.value }],
  }));

  const taglineStyle = useAnimatedStyle(() => ({
    opacity: taglineOpacity.value,
  }));

  return (
    <Animated.View style={[styles.overlay, containerStyle]} pointerEvents="auto">
      <LinearGradient colors={gradients.splash} style={StyleSheet.absoluteFill} />

      {/* Pulsing brand glow aura */}
      <Animated.View style={[styles.glowOrb, glowStyle]}>
        <LinearGradient
          colors={['rgba(168,85,247,0.55)', 'rgba(56,189,248,0.22)', 'rgba(6,9,22,0)']}
          style={styles.glowFill}
        />
      </Animated.View>

      {/* Center animated mark */}
      <View style={styles.center}>
        <View style={styles.logoFrame}>
          <Animated.View style={[styles.orbitRing, ringStyle]}>
            <View style={styles.orbitDot} />
          </Animated.View>

          <Animated.View style={[styles.logoBox, logoStyle]}>
            <Image
              source={require('../../assets/logo-mark.png')}
              style={styles.logo}
              resizeMode="cover"
            />
          </Animated.View>
        </View>

        <Animated.View style={titleStyle}>
          <Text style={styles.brandText}>
            Rhockstar <Text style={styles.brandAccent}>Connect</Text>
          </Text>
        </Animated.View>

        <Animated.View style={taglineStyle}>
          <Text style={styles.tagline}>Network • Careers • Relationships</Text>
        </Animated.View>
      </View>

      <Animated.View style={[styles.footer, taglineStyle]}>
        <View style={styles.loadingTrack}>
          <View style={styles.loadingDot} />
          <View style={[styles.loadingDot, { opacity: 0.6 }]} />
          <View style={[styles.loadingDot, { opacity: 0.35 }]} />
        </View>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 9999,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.bg,
  },
  glowOrb: {
    position: 'absolute',
    width: 340,
    height: 340,
    borderRadius: 170,
    overflow: 'hidden',
  },
  glowFill: {
    width: '100%',
    height: '100%',
    borderRadius: 170,
  },
  center: {
    alignItems: 'center',
  },
  logoFrame: {
    width: 146,
    height: 146,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 22,
  },
  orbitRing: {
    position: 'absolute',
    width: 142,
    height: 142,
    borderRadius: 71,
    borderWidth: 1.5,
    borderColor: 'rgba(168, 85, 247, 0.38)',
    borderTopColor: colors.cyan,
    borderRightColor: colors.brandBright,
  },
  orbitDot: {
    position: 'absolute',
    top: -4,
    left: '50%',
    marginLeft: -4,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.cyan,
  },
  logoBox: {
    width: 108,
    height: 108,
    borderRadius: 28,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.16)',
    shadowColor: colors.brandBright,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.5,
    shadowRadius: 22,
    elevation: 18,
  },
  logo: {
    width: '100%',
    height: '100%',
  },
  brandText: {
    fontSize: 28,
    fontWeight: '800',
    color: colors.white,
    letterSpacing: -0.5,
  },
  brandAccent: {
    color: colors.brandBright,
  },
  tagline: {
    marginTop: 8,
    fontSize: 13,
    fontWeight: '600',
    color: colors.textMuted,
    letterSpacing: 0.8,
  },
  footer: {
    position: 'absolute',
    bottom: 54,
    alignItems: 'center',
  },
  loadingTrack: {
    flexDirection: 'row',
    gap: 8,
  },
  loadingDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: colors.brandBright,
  },
});
