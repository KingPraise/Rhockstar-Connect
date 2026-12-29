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
  const logoScale = useSharedValue(0.45);
  const logoOpacity = useSharedValue(0);
  const logoTilt = useSharedValue(-8);
  const glowScale = useSharedValue(0.75);
  const glowOpacity = useSharedValue(0.2);
  const ringRotate = useSharedValue(0);
  const outerRingRotate = useSharedValue(360);
  const pulseRingScale = useSharedValue(0.9);
  const pulseRingOpacity = useSharedValue(0.55);
  const textOpacity = useSharedValue(0);
  const textTranslateY = useSharedValue(22);
  const taglineOpacity = useSharedValue(0);
  const progress = useSharedValue(0);

  useEffect(() => {
    logoOpacity.value = withTiming(1, { duration: 420, easing: Easing.out(Easing.cubic) });
    logoScale.value = withSpring(1, { damping: 11, stiffness: 115 });
    logoTilt.value = withSpring(0, { damping: 12, stiffness: 110 });

    glowScale.value = withRepeat(
      withSequence(
        withTiming(1.38, { duration: 1050, easing: Easing.inOut(Easing.ease) }),
        withTiming(0.88, { duration: 1050, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      true
    );
    glowOpacity.value = withRepeat(
      withSequence(
        withTiming(0.75, { duration: 1050 }),
        withTiming(0.26, { duration: 1050 })
      ),
      -1,
      true
    );

    ringRotate.value = withRepeat(
      withTiming(360, { duration: 2800, easing: Easing.linear }),
      -1,
      false
    );
    outerRingRotate.value = withRepeat(
      withTiming(0, { duration: 4400, easing: Easing.linear }),
      -1,
      false
    );

    pulseRingScale.value = withRepeat(
      withSequence(
        withTiming(1.65, { duration: 1350, easing: Easing.out(Easing.cubic) }),
        withTiming(0.9, { duration: 0 })
      ),
      -1,
      false
    );
    pulseRingOpacity.value = withRepeat(
      withSequence(
        withTiming(0, { duration: 1350, easing: Easing.out(Easing.cubic) }),
        withTiming(0.5, { duration: 0 })
      ),
      -1,
      false
    );

    textOpacity.value = withDelay(280, withTiming(1, { duration: 480 }));
    textTranslateY.value = withDelay(280, withSpring(0, { damping: 13, stiffness: 130 }));
    taglineOpacity.value = withDelay(560, withTiming(1, { duration: 480 }));
    progress.value = withTiming(1, { duration: 1850, easing: Easing.inOut(Easing.cubic) });
  }, []);

  useEffect(() => {
    if (!ready) return;
    const timer = setTimeout(() => {
      logoScale.value = withTiming(1.18, { duration: 300, easing: Easing.in(Easing.cubic) });
      containerOpacity.value = withTiming(0, { duration: 360 }, (finished) => {
        if (finished) runOnJS(onFinish)();
      });
    }, 1900);
    return () => clearTimeout(timer);
  }, [ready, onFinish]);

  const containerStyle = useAnimatedStyle(() => ({
    opacity: containerOpacity.value,
  }));

  const logoStyle = useAnimatedStyle(() => ({
    opacity: logoOpacity.value,
    transform: [{ scale: logoScale.value }, { rotate: `${logoTilt.value}deg` }],
  }));

  const glowStyle = useAnimatedStyle(() => ({
    opacity: glowOpacity.value,
    transform: [{ scale: glowScale.value }],
  }));

  const ringStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${ringRotate.value}deg` }],
  }));

  const outerRingStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${outerRingRotate.value}deg` }],
  }));

  const pulseRingStyle = useAnimatedStyle(() => ({
    opacity: pulseRingOpacity.value,
    transform: [{ scale: pulseRingScale.value }],
  }));

  const titleStyle = useAnimatedStyle(() => ({
    opacity: textOpacity.value,
    transform: [{ translateY: textTranslateY.value }],
  }));

  const taglineStyle = useAnimatedStyle(() => ({
    opacity: taglineOpacity.value,
  }));

  const barStyle = useAnimatedStyle(() => ({
    width: `${Math.round(progress.value * 100)}%`,
  }));

  return (
    <Animated.View style={[styles.overlay, containerStyle]} pointerEvents="auto">
      <LinearGradient colors={gradients.splash} style={StyleSheet.absoluteFill} />

      <Animated.View style={[styles.glowOrb, glowStyle]}>
        <LinearGradient
          colors={['rgba(168,85,247,0.6)', 'rgba(56,189,248,0.28)', 'rgba(6,9,22,0)']}
          style={styles.glowFill}
        />
      </Animated.View>

      <View style={styles.center}>
        <View style={styles.logoFrame}>
          <Animated.View style={[styles.pulseRing, pulseRingStyle]} />
          <Animated.View style={[styles.outerOrbit, outerRingStyle]}>
            <View style={styles.outerDot} />
          </Animated.View>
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
        <View style={styles.progressTrack}>
          <Animated.View style={[styles.progressFill, barStyle]}>
            <LinearGradient
              colors={['#a855f7', '#38bdf8']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={StyleSheet.absoluteFill}
            />
          </Animated.View>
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
    width: 380,
    height: 380,
    borderRadius: 190,
    overflow: 'hidden',
  },
  glowFill: {
    width: '100%',
    height: '100%',
    borderRadius: 190,
  },
  center: {
    alignItems: 'center',
  },
  logoFrame: {
    width: 176,
    height: 176,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
  },
  pulseRing: {
    position: 'absolute',
    width: 120,
    height: 120,
    borderRadius: 60,
    borderWidth: 1.5,
    borderColor: 'rgba(168, 85, 247, 0.55)',
  },
  outerOrbit: {
    position: 'absolute',
    width: 168,
    height: 168,
    borderRadius: 84,
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.25)',
    borderBottomColor: 'rgba(244, 63, 94, 0.55)',
  },
  outerDot: {
    position: 'absolute',
    bottom: -4,
    left: '50%',
    marginLeft: -4,
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#f43f5e',
  },
  orbitRing: {
    position: 'absolute',
    width: 140,
    height: 140,
    borderRadius: 70,
    borderWidth: 2,
    borderColor: 'rgba(168, 85, 247, 0.28)',
    borderTopColor: colors.cyan,
    borderRightColor: colors.brandBright,
  },
  orbitDot: {
    position: 'absolute',
    top: -4.5,
    left: '50%',
    marginLeft: -4.5,
    width: 9,
    height: 9,
    borderRadius: 4.5,
    backgroundColor: colors.cyan,
  },
  logoBox: {
    width: 106,
    height: 106,
    borderRadius: 28,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.2)',
    shadowColor: colors.brandBright,
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.6,
    shadowRadius: 24,
    elevation: 20,
  },
  logo: {
    width: '100%',
    height: '100%',
  },
  brandText: {
    fontSize: 30,
    fontWeight: '900',
    color: colors.white,
    letterSpacing: -0.6,
  },
  brandAccent: {
    color: colors.brandBright,
  },
  tagline: {
    marginTop: 8,
    fontSize: 13,
    fontWeight: '600',
    color: colors.textMuted,
    letterSpacing: 0.9,
  },
  footer: {
    position: 'absolute',
    bottom: 58,
    alignItems: 'center',
    width: '100%',
  },
  progressTrack: {
    width: 164,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.1)',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 2,
    overflow: 'hidden',
  },
});
