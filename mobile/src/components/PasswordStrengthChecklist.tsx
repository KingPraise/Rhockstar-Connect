import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { colors } from '../theme/colors';

export function checkPasswordRules(password: string) {
  return [
    { id: 'len', label: 'At least 8 characters', passed: password.length >= 8 },
    { id: 'upper', label: 'One uppercase letter (A–Z)', passed: /[A-Z]/.test(password) },
    { id: 'lower', label: 'One lowercase letter (a–z)', passed: /[a-z]/.test(password) },
    { id: 'num', label: 'One number (0–9)', passed: /\d/.test(password) },
  ];
}

export function PasswordStrengthChecklist({ password }: { password: string }) {
  const rules = checkPasswordRules(password);
  const passedCount = rules.filter((r) => r.passed).length;

  const strengthLabel =
    passedCount === 0
      ? 'Start typing'
      : passedCount <= 1
        ? 'Weak'
        : passedCount === 2
          ? 'Fair'
          : passedCount === 3
            ? 'Good'
            : 'Strong';

  const strengthColor =
    passedCount <= 1
      ? colors.rose
      : passedCount === 2
        ? colors.amber
        : passedCount === 3
          ? colors.cyan
          : colors.emerald;

  return (
    <Animated.View entering={FadeInDown.duration(220)} style={styles.container}>
      <View style={styles.barHeader}>
        <Text style={styles.barTitle}>Password Strength</Text>
        <Text style={[styles.barLabel, { color: strengthColor }]}>{strengthLabel}</Text>
      </View>

      <View style={styles.bars}>
        {[0, 1, 2, 3].map((idx) => (
          <View
            key={idx}
            style={[
              styles.segment,
              {
                backgroundColor:
                  idx < passedCount ? strengthColor : 'rgba(255,255,255,0.09)',
              },
            ]}
          />
        ))}
      </View>

      <View style={styles.rulesList}>
        {rules.map((rule) => (
          <View key={rule.id} style={styles.ruleRow}>
            <Ionicons
              name={rule.passed ? 'checkmark-circle' : 'ellipse-outline'}
              size={16}
              color={rule.passed ? colors.emerald : colors.textDim}
            />
            <Text style={[styles.ruleText, rule.passed && styles.rulePassed]}>
              {rule.label}
            </Text>
          </View>
        ))}
      </View>
    </Animated.View>
  );
}

export function PasswordMatchBadge({
  password,
  confirmPassword,
}: {
  password: string;
  confirmPassword: string;
}) {
  if (!confirmPassword) return null;
  const matches = password === confirmPassword;
  return (
    <Animated.View
      entering={FadeInDown.duration(180)}
      style={[
        styles.matchPill,
        {
          backgroundColor: matches ? colors.emeraldSoft : colors.roseSoft,
          borderColor: matches ? 'rgba(16,185,129,0.35)' : 'rgba(244,63,94,0.35)',
        },
      ]}
    >
      <Ionicons
        name={matches ? 'checkmark-circle' : 'close-circle'}
        size={15}
        color={matches ? colors.emerald : colors.rose}
      />
      <Text
        style={[
          styles.matchText,
          { color: matches ? colors.emerald : colors.rose },
        ]}
      >
        {matches ? 'Passwords match' : 'Passwords do not match'}
      </Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginTop: 8,
    padding: 12,
    borderRadius: 14,
    backgroundColor: 'rgba(15,23,42,0.72)',
    borderWidth: 1,
    borderColor: colors.border,
    gap: 8,
  },
  barHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  barTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  barLabel: {
    fontSize: 11,
    fontWeight: '800',
  },
  bars: {
    flexDirection: 'row',
    gap: 5,
  },
  segment: {
    flex: 1,
    height: 4,
    borderRadius: 2,
  },
  rulesList: {
    gap: 5,
    paddingTop: 2,
  },
  ruleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  ruleText: {
    fontSize: 12,
    color: colors.textMuted,
    fontWeight: '500',
  },
  rulePassed: {
    color: colors.emerald,
    fontWeight: '600',
  },
  matchPill: {
    marginTop: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  matchText: {
    fontSize: 12,
    fontWeight: '700',
  },
});
