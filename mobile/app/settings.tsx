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
  EmailAuthProvider,
  reauthenticateWithCredential,
  sendEmailVerification,
  updatePassword,
} from 'firebase/auth';
import { auth } from '../src/lib/firebase';
import {
  getNotificationPrefs,
  previewToneChime,
  setNotificationPrefs,
  type ToneOption,
} from '../src/lib/notifications';
import {
  becomeEmployerAccount,
  fetchUserById,
  unblockUser,
  updateUserProfile,
} from '../src/lib/services';
import { deleteAccountOnServer } from '../src/lib/api';
import { logoutUser } from '../src/lib/auth';
import { useAuthStore, type UserProfile } from '../src/store/useAuthStore';
import { GradientButton } from '../src/components/GradientButton';
import { useOnboardingTourStore } from '../src/components/OnboardingTourModal';
import { showToast } from '../src/components/ToastBanner';
import { colors } from '../src/theme/colors';

const TONES: Array<{ id: ToneOption; label: string }> = [
  { id: 'crystal', label: 'Crystal Chime' },
  { id: 'bell', label: 'Vibrant Bell' },
  { id: 'pulse', label: 'Double Pulse' },
  { id: 'alert', label: 'Alert Pop' },
];

type SettingsSection = 'account' | 'security' | 'notifications' | 'privacy' | 'billing';

export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const {
    user,
    profile,
    setProfile,
    aiWidgetVisible,
    setAiWidgetVisible,
  } = useAuthStore();
  const startTour = useOnboardingTourStore((s) => s.startTour);

  const [section, setSection] = useState<SettingsSection>('account');
  const [sound, setSound] = useState(true);
  const [vibrate, setVibrate] = useState(true);
  const [tone, setTone] = useState<ToneOption>('crystal');
  const [notifSettings, setNotifSettings] = useState({
    messages: true,
    likesComments: true,
    connections: true,
    jobs: true,
    dating: true,
    announcements: true,
  });

  // Security — Change Password
  const [currPass, setCurrPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [changingPass, setChangingPass] = useState(false);

  // Blocked profiles map
  const [blockedProfiles, setBlockedProfiles] = useState<Record<string, UserProfile>>({});

  // Account deletion
  const [deleteText, setDeleteText] = useState('');
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    void getNotificationPrefs().then((p) => {
      setSound(p.soundEnabled);
      setVibrate(p.vibrationEnabled);
      setTone(p.tone);
    });
    if (profile?.notificationSettings) {
      setNotifSettings((prev) => ({ ...prev, ...profile.notificationSettings }));
    }
  }, [profile?.uid]);

  useEffect(() => {
    const ids = profile?.blockedUsers || [];
    if (ids.length === 0) return;
    void Promise.all(ids.slice(0, 30).map((id) => fetchUserById(id))).then((loaded) => {
      const map: Record<string, UserProfile> = {};
      loaded.forEach((u) => {
        if (u) map[u.uid] = u;
      });
      setBlockedProfiles(map);
    });
  }, [profile?.blockedUsers?.length]);

  const toggleNotifCat = async (key: keyof typeof notifSettings, val: boolean) => {
    const next = { ...notifSettings, [key]: val };
    setNotifSettings(next);
    if (profile) {
      setProfile({ ...profile, notificationSettings: next });
      await updateUserProfile(profile.uid, { notificationSettings: next }, profile);
    }
  };

  const handleChangePassword = async () => {
    if (!auth.currentUser || !auth.currentUser.email) {
      Alert.alert('Unavailable', 'Password change requires an email/password account.');
      return;
    }
    if (!currPass || newPass.length < 6) {
      Alert.alert('Validation', 'Enter your current password and a new password (min 6 chars).');
      return;
    }
    setChangingPass(true);
    try {
      const cred = EmailAuthProvider.credential(auth.currentUser.email, currPass);
      await reauthenticateWithCredential(auth.currentUser, cred);
      await updatePassword(auth.currentUser, newPass);
      setCurrPass('');
      setNewPass('');
      showToast('Password updated successfully!', 'success');
    } catch (err) {
      Alert.alert('Could Not Update Password', (err as Error).message || 'Check your current password.');
    } finally {
      setChangingPass(false);
    }
  };

  const handleUpgradeEmployer = () => {
    if (!profile) return;
    Alert.alert(
      'Upgrade to Employer Account?',
      'Employer accounts can post job vacancies, manage applicants in the Cross-Job ATS Kanban, and run brand campaigns. (Dating discovery is hidden for employer accounts.)',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Switch to Employer',
          onPress: async () => {
            await becomeEmployerAccount(profile.uid);
            setProfile({ ...profile, accountType: 'employer', isProfessional: true });
            showToast('Upgraded to Employer Account!', 'success');
          },
        },
      ]
    );
  };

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
        <Text style={styles.title}>Settings & Controls</Text>
        <View style={{ width: 32 }} />
      </View>

      {/* 5 Settings Tabs */}
      <View style={styles.tabsBar}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 7, paddingHorizontal: 12, paddingVertical: 8 }}>
          {(
            [
              { id: 'account', label: 'Account', icon: 'person-outline' },
              { id: 'security', label: 'Security', icon: 'shield-checkmark-outline' },
              { id: 'notifications', label: 'Alerts & Chime', icon: 'notifications-outline' },
              { id: 'privacy', label: 'Privacy & Safety', icon: 'lock-closed-outline' },
              { id: 'billing', label: 'Plan & Legal', icon: 'diamond-outline' },
            ] as const
          ).map((t) => {
            const active = section === t.id;
            return (
              <Pressable
                key={t.id}
                style={[styles.tabPill, active && styles.tabPillActive]}
                onPress={() => setSection(t.id)}
              >
                <Ionicons name={t.icon} size={14} color={active ? colors.white : colors.textMuted} />
                <Text style={[styles.tabTxt, active && { color: colors.white }]}>{t.label}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <ScrollView contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 36 }]}>
        {section === 'account' && (
          <>
            <Text style={styles.section}>Account & Experience</Text>
            <View style={styles.card}>
              <Pressable style={styles.row} onPress={() => router.push('/edit-profile')}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.label}>Edit Name, @Username & Profile</Text>
                  <Text style={styles.sub}>@{profile?.username || 'member'} • {profile?.email}</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.textDim} />
              </Pressable>

              <View style={[styles.row, styles.borderTop]}>
                <View style={{ flex: 1, paddingRight: 10 }}>
                  <Text style={styles.label}>Floating Rhockstar AI Assistant</Text>
                  <Text style={styles.sub}>Show draggable AI helper button on tabs</Text>
                </View>
                <Switch
                  value={aiWidgetVisible}
                  onValueChange={setAiWidgetVisible}
                  trackColor={{ true: colors.brand, false: '#334155' }}
                />
              </View>

              <Pressable
                style={[styles.row, styles.borderTop]}
                onPress={() => {
                  startTour();
                }}
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.label}>Replay Platform Walkthrough Tour</Text>
                  <Text style={styles.sub}>Launch the 7-step feature spotlight guide</Text>
                </View>
                <Ionicons name="play-circle-outline" size={20} color={colors.brandBright} />
              </Pressable>

              {profile?.accountType !== 'employer' && (
                <Pressable style={[styles.row, styles.borderTop]} onPress={handleUpgradeEmployer}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.label, { color: colors.cyan }]}>
                      Switch to Employer Account
                    </Text>
                    <Text style={styles.sub}>
                      Unlock job posting, company storefront, and Cross-Job ATS Kanban
                    </Text>
                  </View>
                  <Ionicons name="business-outline" size={20} color={colors.cyan} />
                </Pressable>
              )}
            </View>
          </>
        )}

        {section === 'security' && (
          <>
            <Text style={styles.section}>Email Verification</Text>
            <View style={styles.card}>
              <View style={styles.row}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.label}>{user?.email || profile?.email}</Text>
                  <Text style={{ color: user?.emailVerified ? colors.emerald : colors.amber, fontSize: 12, fontWeight: '700', marginTop: 2 }}>
                    {user?.emailVerified ? 'Verified Email ✓' : 'Email Not Yet Verified'}
                  </Text>
                </View>
                {!user?.emailVerified && auth.currentUser && (
                  <Pressable
                    style={styles.smallBtn}
                    onPress={async () => {
                      if (!auth.currentUser) return;
                      await sendEmailVerification(auth.currentUser).catch(() => {});
                      showToast('Verification email sent!', 'success');
                    }}
                  >
                    <Text style={styles.smallBtnTxt}>Verify</Text>
                  </Pressable>
                )}
              </View>
            </View>

            <Text style={styles.section}>Change Password</Text>
            <View style={[styles.card, { gap: 10 }]}>
              <TextInput
                style={styles.input}
                placeholder="Current password"
                placeholderTextColor={colors.textDim}
                secureTextEntry
                value={currPass}
                onChangeText={setCurrPass}
              />
              <TextInput
                style={styles.input}
                placeholder="New password (min 6 characters)"
                placeholderTextColor={colors.textDim}
                secureTextEntry
                value={newPass}
                onChangeText={setNewPass}
              />
              <GradientButton
                title="Update Password"
                onPress={() => void handleChangePassword()}
                loading={changingPass}
                disabled={!currPass || newPass.length < 6}
              />
            </View>

            <Pressable
              style={[styles.card, { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 6 }]}
              onPress={async () => {
                await logoutUser();
                router.replace('/welcome');
              }}
            >
              <Ionicons name="log-out-outline" size={18} color={colors.rose} />
              <Text style={{ color: colors.rose, fontSize: 14.5, fontWeight: '800' }}>Sign Out</Text>
            </Pressable>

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
                onPress={() => void handleDeleteAccount()}
                loading={deleting}
                colors={['#e11d48', '#be123c']}
              />
            </View>
          </>
        )}

        {section === 'notifications' && (
          <>
            <Text style={styles.section}>Device Sound & Chime</Text>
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
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Text style={styles.label}>Alert Tone</Text>
                  <Pressable
                    style={styles.smallBtn}
                    onPress={() => void previewToneChime(tone)}
                  >
                    <Ionicons name="volume-high-outline" size={14} color={colors.white} />
                    <Text style={styles.smallBtnTxt}>Test Chime</Text>
                  </Pressable>
                </View>
                <View style={styles.toneRow}>
                  {TONES.map((t) => (
                    <Pressable
                      key={t.id}
                      onPress={() => {
                        setTone(t.id);
                        void setNotificationPrefs({ tone: t.id });
                        void previewToneChime(t.id);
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

            <Text style={styles.section}>Category Preferences (Synced)</Text>
            <View style={styles.card}>
              {(
                [
                  { key: 'messages', label: 'Direct & Community Messages' },
                  { key: 'likesComments', label: 'Post Likes, Replies & @Mentions' },
                  { key: 'connections', label: 'Connection Requests & Follows' },
                  { key: 'jobs', label: 'Job Applications & ATS Updates' },
                  { key: 'dating', label: 'Dating Likes & Mutual Matches' },
                  { key: 'announcements', label: 'Platform Announcements' },
                ] as const
              ).map((cat, idx) => (
                <View key={cat.key} style={[styles.row, idx > 0 && styles.borderTop]}>
                  <Text style={styles.label}>{cat.label}</Text>
                  <Switch
                    value={notifSettings[cat.key]}
                    onValueChange={(v) => void toggleNotifCat(cat.key, v)}
                    trackColor={{ true: colors.brand, false: '#334155' }}
                  />
                </View>
              ))}
            </View>
          </>
        )}

        {section === 'privacy' && (
          <>
            <Text style={styles.section}>Visibility & Privacy</Text>
            <View style={styles.card}>
              <Pressable style={styles.row} onPress={() => router.push('/edit-profile')}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.label}>Profile Visibility</Text>
                  <Text style={styles.sub}>
                    Currently: {(profile?.visibility || 'public').toUpperCase()}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.textDim} />
              </Pressable>
              {profile?.accountType !== 'employer' && (
                <Pressable style={[styles.row, styles.borderTop]} onPress={() => router.push('/dating-setup')}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.label}>Double-Blind Incognito Dating</Text>
                    <Text style={styles.sub}>
                      {profile?.datingIncognito ? 'Enabled (Pro/Elite)' : 'Off — Configure in Dating Setup'}
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={colors.textDim} />
                </Pressable>
              )}
            </View>

            <Text style={styles.section}>Blocked Users ({blocked.length})</Text>
            <View style={styles.card}>
              {blocked.length === 0 ? (
                <Text style={styles.emptyText}>No blocked users.</Text>
              ) : (
                blocked.map((uid, idx) => {
                  const bp = blockedProfiles[uid];
                  return (
                    <View key={uid} style={[styles.row, idx > 0 && styles.borderTop]}>
                      <View style={{ flex: 1, marginRight: 10 }}>
                        <Text style={styles.label} numberOfLines={1}>
                          {bp ? bp.fullName : uid}
                        </Text>
                        {bp?.username && <Text style={styles.sub}>@{bp.username}</Text>}
                      </View>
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
                  );
                })
              )}
            </View>
          </>
        )}

        {section === 'billing' && (
          <>
            <Text style={styles.section}>Membership Plan</Text>
            <View style={[styles.card, { gap: 10 }]}>
              <Text style={styles.label}>
                Current Plan: {(profile?.subscriptionTier || 'free').toUpperCase()}
              </Text>
              {profile?.premiumUntil && (
                <Text style={styles.sub}>
                  Active until: {new Date(profile.premiumUntil).toLocaleDateString()}
                </Text>
              )}
              <GradientButton
                title="View Plans & Multi-Currency Pricing"
                onPress={() => router.push('/premium' as never)}
              />
            </View>

            <Text style={styles.section}>Legal & Compliance</Text>
            <View style={styles.card}>
              <Pressable style={styles.row} onPress={() => router.push('/privacy' as never)}>
                <Text style={styles.label}>Privacy Policy (NDPA)</Text>
                <Ionicons name="chevron-forward" size={18} color={colors.textDim} />
              </Pressable>
              <Pressable style={[styles.row, styles.borderTop]} onPress={() => router.push('/terms' as never)}>
                <Text style={styles.label}>Terms of Service</Text>
                <Ionicons name="chevron-forward" size={18} color={colors.textDim} />
              </Pressable>
              <Pressable style={[styles.row, styles.borderTop]} onPress={() => router.push('/delete-account' as never)}>
                <Text style={[styles.label, { color: colors.rose }]}>Account & Data Deletion Guide</Text>
                <Ionicons name="chevron-forward" size={18} color={colors.textDim} />
              </Pressable>
            </View>
          </>
        )}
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
  tabsBar: {
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  tabPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: colors.input,
    borderWidth: 1,
    borderColor: colors.border,
  },
  tabPillActive: { backgroundColor: colors.brand, borderColor: colors.brandBright },
  tabTxt: { color: colors.textMuted, fontSize: 12, fontWeight: '800' },
  scroll: { padding: 14, gap: 10 },
  section: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginTop: 8,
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
  label: { color: colors.white, fontSize: 14, fontWeight: '700' },
  sub: { color: colors.textMuted, fontSize: 12, marginTop: 2 },
  input: {
    backgroundColor: colors.input,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 12,
    color: colors.white,
    fontSize: 14,
  },
  smallBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: colors.brand,
  },
  smallBtnTxt: { color: colors.white, fontSize: 11.5, fontWeight: '800' },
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
