import { useEffect, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import {
  getNotificationPrefs,
  setNotificationPrefs,
  type ToneOption,
} from '../src/lib/notifications';
import { unblockUser } from '../src/lib/services';
import { deleteAccountOnServer } from '../src/lib/api';
import { logoutUser } from '../src/lib/auth';
import { useAuthStore } from '../src/store/useAuthStore';
import { GradientButton } from '../src/components/GradientButton';
import { colors } from '../src/theme/colors';

const TONES: Array<{ id: ToneOption; label: string }> = [
  { id: 'crystal', label: 'Crystal Chime' },
  { id: 'bell', label: 'Vibrant Bell' },
  { id: 'pulse', label: 'Double Pulse' },
  { id: 'alert', label: 'Alert Pop' },
];

export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const { profile, setProfile } = useAuthStore();
  const [sound, setSound] = useState(true);
  const [vibrate, setVibrate] = useState(true);
  const [tone, setTone] = useState<ToneOption>('crystal');
  const [deleteText, setDeleteText] = useState('');
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    void getNotificationPrefs().then((p) => {
      setSound(p.soundEnabled);
      setVibrate(p.vibrationEnabled);
      setTone(p.tone);
    });
  }, []);

  const handleDeleteAccount = async () => {
    if (deleteText !== 'DELETE') {
      Alert.alert('Confirm Deletion', 'Type DELETE in capital letters to permanently remove your account.');
      return;
    }
    setDeleting(true);
    const res = await deleteAccountOnServer();
    setDeleting(false);
    if (res.success) {
      await logoutUser();
      router.replace('/welcome');
    } else {
      Alert.alert('Could Not Delete', res.error || 'Please sign in again and retry.');
    }
  };

  const blocked = profile?.blockedUsers || [];

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={20} color={colors.white} />
        </Pressable>
        <Text style={styles.title}>Settings & Safety</Text>
        <View style={{ width: 32 }} />
      </View>

      <ScrollView contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 36 }]}>
        <Text style={styles.section}>Notifications</Text>
        <View style={styles.card}>
          <View style={styles.row}>
            <Text style={styles.label}>Sound Alerts</Text>
            <Switch
              value={sound}
              onValueChange={(v) => {
                setSound(v);
                void setNotificationPrefs({ soundEnabled: v });
              }}
              trackColor={{ true: colors.brand, false: '#334155' }}
            />
          </View>
          <View style={[styles.row, styles.borderTop]}>
            <Text style={styles.label}>Vibration</Text>
            <Switch
              value={vibrate}
              onValueChange={(v) => {
                setVibrate(v);
                void setNotificationPrefs({ vibrationEnabled: v });
              }}
              trackColor={{ true: colors.brand, false: '#334155' }}
            />
          </View>
          <View style={[styles.toneWrap, styles.borderTop]}>
            <Text style={styles.label}>Alert Tone</Text>
            <View style={styles.toneRow}>
              {TONES.map((t) => (
                <Pressable
                  key={t.id}
                  onPress={() => {
                    setTone(t.id);
                    void setNotificationPrefs({ tone: t.id });
                  }}
                  style={[styles.tonePill, tone === t.id && styles.tonePillActive]}
                >
                  <Text style={[styles.toneText, tone === t.id && { color: colors.white }]}>
                    {t.label}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
        </View>

        <Text style={styles.section}>Blocked Users ({blocked.length})</Text>
        <View style={styles.card}>
          {blocked.length === 0 ? (
            <Text style={styles.emptyText}>No blocked users.</Text>
          ) : (
            blocked.map((uid, idx) => (
              <View key={uid} style={[styles.row, idx > 0 && styles.borderTop]}>
                <Text style={styles.uidText} numberOfLines={1}>
                  {uid}
                </Text>
                <Pressable
                  style={styles.unblockBtn}
                  onPress={async () => {
                    if (!profile) return;
                    await unblockUser(profile.uid, uid);
                    setProfile({
                      ...profile,
                      blockedUsers: blocked.filter((id) => id !== uid),
                    });
                  }}
                >
                  <Text style={styles.unblockText}>Unblock</Text>
                </Pressable>
              </View>
            ))
          )}
        </View>

        <Text style={[styles.section, { color: colors.rose }]}>Danger Zone</Text>
        <View style={[styles.card, { borderColor: 'rgba(244,63,94,0.35)', gap: 10 }]}>
          <Text style={styles.dangerDesc}>
            Permanently delete your Rhockstar Connect account and data. Type DELETE below to confirm.
          </Text>
          <TextInput
            style={styles.dangerInput}
            placeholder="Type DELETE"
            placeholderTextColor={colors.textDim}
            value={deleteText}
            onChangeText={setDeleteText}
            autoCapitalize="characters"
          />
          <GradientButton
            title="Permanently Delete Account"
            onPress={handleDeleteAccount}
            loading={deleting}
            colors={['#e11d48', '#be123c']}
          />
        </View>

        <Text style={styles.section}>Legal & Policies</Text>
        <View style={styles.card}>
          <Pressable style={styles.row} onPress={() => router.push('/privacy' as never)}>
            <Text style={styles.label}>Privacy Policy</Text>
            <Ionicons name="chevron-forward" size={18} color={colors.textDim} />
          </Pressable>
          <Pressable style={[styles.row, styles.borderTop]} onPress={() => router.push('/terms' as never)}>
            <Text style={styles.label}>Terms of Service</Text>
            <Ionicons name="chevron-forward" size={18} color={colors.textDim} />
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 11,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  backBtn: { padding: 6 },
  title: { color: colors.white, fontSize: 17, fontWeight: '800' },
  scroll: { padding: 14, gap: 10 },
  section: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginTop: 10,
    marginLeft: 4,
  },
  card: {
    backgroundColor: colors.card,
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
  },
  borderTop: { borderTopWidth: 1, borderTopColor: colors.border },
  label: { color: colors.white, fontSize: 14.5, fontWeight: '700' },
  toneWrap: { paddingTop: 10, gap: 10 },
  toneRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tonePill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: colors.input,
    borderWidth: 1,
    borderColor: colors.border,
  },
  tonePillActive: { backgroundColor: colors.brand, borderColor: colors.brand },
  toneText: { color: colors.textSecondary, fontSize: 12, fontWeight: '700' },
  emptyText: { color: colors.textMuted, fontSize: 13.5, paddingVertical: 6 },
  uidText: { color: colors.textSecondary, fontSize: 13, flex: 1, marginRight: 10 },
  unblockBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: colors.emeraldSoft,
  },
  unblockText: { color: colors.emerald, fontSize: 12, fontWeight: '800' },
  dangerDesc: { color: colors.textSecondary, fontSize: 13, lineHeight: 19 },
  dangerInput: {
    backgroundColor: colors.input,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(244,63,94,0.35)',
    padding: 12,
    color: colors.white,
    fontWeight: '700',
  },
});
