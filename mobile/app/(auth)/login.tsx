import { useEffect, useState } from 'react';
import {
  Alert,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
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
import { loginUser, resetPassword } from '../../src/lib/auth';
import { GradientButton } from '../../src/components/GradientButton';
import { GoogleSignInButton } from '../../src/components/GoogleSignInButton';
import { colors } from '../../src/theme/colors';

const REMEMBER_KEY = 'rhockstar_remembered_email';

export default function LoginScreen() {
  const insets = useSafeAreaInsets();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [sendingReset, setSendingReset] = useState(false);

  const orbFloat = useSharedValue(0);

  useEffect(() => {
    void AsyncStorage.getItem(REMEMBER_KEY).then((val) => {
      if (val) setIdentifier(val);
    });
    orbFloat.value = withRepeat(
      withSequence(
        withTiming(-18, { duration: 3400, easing: Easing.inOut(Easing.ease) }),
        withTiming(18, { duration: 3400, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      true
    );
  }, []);

  const orbStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: orbFloat.value }],
  }));

  const handleLogin = async () => {
    if (loading) return;
    setError('');
    setLoading(true);
    try {
      if (rememberMe) {
        await AsyncStorage.setItem(REMEMBER_KEY, identifier.trim());
      } else {
        await AsyncStorage.removeItem(REMEMBER_KEY);
      }

      const res = await loginUser(identifier, password);
      if (res.success) {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        router.replace('/(tabs)/feed');
      } else {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        setError(res.error || 'Could not log in.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleForgot = () => {
    setForgotEmail(identifier.includes('@') ? identifier.trim() : '');
    setForgotOpen(true);
  };

  const submitForgot = async () => {
    if (!forgotEmail.includes('@') || sendingReset) {
      Alert.alert('Valid Email Required', 'Please enter a valid email address.');
      return;
    }
    setSendingReset(true);
    try {
      const res = await resetPassword(forgotEmail.trim());
      if (res.success) {
        setForgotOpen(false);
        Alert.alert('Reset Link Sent', `Check ${forgotEmail.trim()} for password reset instructions.`);
      } else {
        Alert.alert('Could Not Send', res.error || 'Please try again.');
      }
    } finally {
      setSendingReset(false);
    }
  };

  return (
    <View style={styles.root}>
      <LinearGradient colors={['#180d33', '#090d1f', '#040611']} style={StyleSheet.absoluteFill} />
      <Animated.View pointerEvents="none" style={[styles.ambientOrb, orbStyle]} />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={[
            styles.scroll,
            { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 28 },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Logo cleanly navigates back to Welcome (NO redirect loop!) */}
          <Animated.View entering={FadeInUp.duration(340)} style={styles.topRow}>
            <Pressable
              style={styles.backBtn}
              onPress={() => router.replace('/welcome')}
            >
              <Ionicons name="arrow-back" size={20} color={colors.white} />
            </Pressable>

            <Pressable
              style={styles.logoWrap}
              onPress={() => router.replace('/welcome')}
            >
              <Image
                source={require('../../assets/logo-mark.png')}
                style={styles.logo}
                resizeMode="cover"
              />
              <Text style={styles.brand}>
                Rhockstar <Text style={{ color: colors.brandBright }}>Connect</Text>
              </Text>
            </Pressable>
            <View style={{ width: 38 }} />
          </Animated.View>

          <Animated.View entering={FadeInDown.delay(80).duration(360)} style={styles.headingBox}>
            <Text style={styles.title}>Welcome Back</Text>
            <Text style={styles.subtitle}>
              Sign in to continue connecting, discovering jobs, and meeting matches.
            </Text>
          </Animated.View>

          <Animated.View entering={FadeInDown.delay(150).duration(380)} style={styles.card}>
            {Boolean(error) && (
              <View style={styles.errorBox}>
                <Ionicons name="alert-circle" size={18} color={colors.rose} />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            )}

            <View style={styles.field}>
              <Text style={styles.label}>Email or Username</Text>
              <View style={styles.inputWrap}>
                <Ionicons name="mail-outline" size={18} color={colors.textDim} />
                <TextInput
                  style={styles.input}
                  placeholder="you@example.com or @username"
                  placeholderTextColor={colors.textDim}
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="username"
                  textContentType="username"
                  importantForAutofill="yes"
                  value={identifier}
                  onChangeText={setIdentifier}
                  returnKeyType="next"
                />
              </View>
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>Password</Text>
              <View style={styles.inputWrap}>
                <Ionicons name="lock-closed-outline" size={18} color={colors.textDim} />
                <TextInput
                  style={styles.input}
                  placeholder="Enter your password"
                  placeholderTextColor={colors.textDim}
                  secureTextEntry={!showPass}
                  autoComplete="current-password"
                  textContentType="password"
                  importantForAutofill="yes"
                  value={password}
                  onChangeText={setPassword}
                  returnKeyType="go"
                  onSubmitEditing={handleLogin}
                />
                <Pressable onPress={() => setShowPass(!showPass)} hitSlop={8}>
                  <Ionicons
                    name={showPass ? 'eye-off-outline' : 'eye-outline'}
                    size={20}
                    color={colors.textMuted}
                  />
                </Pressable>
              </View>
            </View>

            <View style={styles.metaRow}>
              <Pressable
                style={styles.rememberRow}
                onPress={() => setRememberMe(!rememberMe)}
              >
                <Ionicons
                  name={rememberMe ? 'checkbox' : 'square-outline'}
                  size={18}
                  color={rememberMe ? colors.brandBright : colors.textDim}
                />
                <Text style={styles.rememberText}>Remember me</Text>
              </Pressable>

              <Pressable onPress={handleForgot}>
                <Text style={styles.forgotText}>Forgot Password?</Text>
              </Pressable>
            </View>

            <GradientButton
              title="Sign In"
              onPress={handleLogin}
              loading={loading}
              disabled={!identifier.trim() || !password}
              style={{ marginTop: 6 }}
            />

            <GoogleSignInButton label="Continue with Google" />
          </Animated.View>

          <Animated.View entering={FadeInDown.delay(220).duration(380)} style={styles.footer}>
            <Text style={styles.footerText}>New to Rhockstar Connect? </Text>
            <Pressable onPress={() => router.push('/(auth)/register')}>
              <Text style={styles.footerLink}>Create Account</Text>
            </Pressable>
          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Standalone Reset Password Modal */}
      <Modal
        visible={forgotOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setForgotOpen(false)}
      >
        <Pressable
          style={{
            flex: 1,
            backgroundColor: 'rgba(2,6,23,0.82)',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 22,
          }}
          onPress={() => setForgotOpen(false)}
        >
          <Pressable
            style={{
              width: '100%',
              maxWidth: 360,
              backgroundColor: colors.surface,
              borderRadius: 22,
              padding: 20,
              borderWidth: 1,
              borderColor: colors.borderStrong,
              gap: 12,
            }}
            onPress={(e) => e.stopPropagation()}
          >
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={{ color: colors.white, fontSize: 17, fontWeight: '900' }}>
                Reset Password
              </Text>
              <Pressable onPress={() => setForgotOpen(false)} hitSlop={8}>
                <Ionicons name="close" size={21} color={colors.textMuted} />
              </Pressable>
            </View>
            <Text style={{ color: colors.textMuted, fontSize: 13.5, lineHeight: 19 }}>
              Enter your registered email address and we will send you a secure password reset link.
            </Text>
            <View style={styles.inputWrap}>
              <Ionicons name="mail-outline" size={18} color={colors.textDim} />
              <TextInput
                style={styles.input}
                placeholder="you@example.com"
                placeholderTextColor={colors.textDim}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                value={forgotEmail}
                onChangeText={setForgotEmail}
              />
            </View>
            <GradientButton
              title="Send Reset Link"
              onPress={() => void submitForgot()}
              loading={sendingReset}
              disabled={!forgotEmail.includes('@')}
            />
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg, overflow: 'hidden' },
  ambientOrb: {
    position: 'absolute',
    top: -40,
    right: -70,
    width: 240,
    height: 240,
    borderRadius: 120,
    backgroundColor: 'rgba(168,85,247,0.22)',
  },
  scroll: { flexGrow: 1, paddingHorizontal: 22 },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 32,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoWrap: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  logo: { width: 32, height: 32, borderRadius: 9 },
  brand: { fontSize: 17, fontWeight: '800', color: colors.white },
  headingBox: { marginBottom: 24 },
  title: { fontSize: 32, fontWeight: '900', color: colors.white, letterSpacing: -0.6 },
  subtitle: { fontSize: 14.5, lineHeight: 21, color: colors.textMuted, marginTop: 6 },
  card: {
    backgroundColor: 'rgba(19,28,49,0.88)',
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    gap: 16,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.roseSoft,
    borderColor: 'rgba(244,63,94,0.35)',
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
  },
  errorText: { color: '#fda4af', fontSize: 13, fontWeight: '600', flex: 1 },
  field: { gap: 7 },
  label: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.input,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 14,
    height: 52,
  },
  input: { flex: 1, color: colors.white, fontSize: 15 },
  metaRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  rememberRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  rememberText: { color: colors.textSecondary, fontSize: 13, fontWeight: '600' },
  forgotText: { color: colors.brandBright, fontSize: 13, fontWeight: '700' },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 26,
  },
  footerText: { color: colors.textMuted, fontSize: 14 },
  footerLink: { color: colors.brandBright, fontSize: 14, fontWeight: '800' },
});
