import { useEffect, useState } from 'react';
import {
  Alert,
  FlatList,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import {
  createNativeAdvertisement,
  deleteAdCampaign,
  subscribeToCompanyAds,
  updateAdCampaignStatus,
  type Advertisement,
} from '../src/lib/services';
import { useAuthStore } from '../src/store/useAuthStore';
import { GradientButton } from '../src/components/GradientButton';
import { colors } from '../src/theme/colors';

const DURATIONS = [
  { days: 1, label: '1 Day', price: 5000 },
  { days: 7, label: '7 Days', price: 15000 },
  { days: 30, label: '30 Days', price: 50000 },
];

const CTA_LIST = ['Learn More', 'Contact Us', 'Apply Now', 'Join Now', 'Book Now'];

export default function EmployerAdsScreen() {
  const insets = useSafeAreaInsets();
  const { profile } = useAuthStore();
  const [ads, setAds] = useState<Advertisement[]>([]);
  const [createOpen, setCreateOpen] = useState(false);

  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [targetUrl, setTargetUrl] = useState('');
  const [ctaText, setCtaText] = useState(CTA_LIST[0]);
  const [durationIdx, setDurationIdx] = useState(1);
  const [mediaUri, setMediaUri] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!profile?.uid) return;
    const unsub = subscribeToCompanyAds(profile.uid, setAds);
    return () => unsub();
  }, [profile?.uid]);

  const pickImage = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return;
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.8,
    });
    if (!res.canceled && res.assets[0]?.uri) {
      setMediaUri(res.assets[0].uri);
    }
  };

  const handleCreate = async () => {
    if (!profile || !title.trim() || !content.trim() || !targetUrl.trim()) {
      Alert.alert('Missing Fields', 'Please enter headline, body copy, and destination link.');
      return;
    }
    let formattedUrl = targetUrl.trim();
    if (!/^https?:\/\//i.test(formattedUrl) && !formattedUrl.startsWith('mailto:') && !formattedUrl.startsWith('tel:')) {
      formattedUrl = `https://${formattedUrl}`;
    }
    const tier = DURATIONS[durationIdx];
    setSubmitting(true);
    try {
      await createNativeAdvertisement({
        companyId: profile.uid,
        companyName: profile.fullName || profile.username,
        companyLogo: profile.avatar || '',
        companyEmail: profile.email || '',
        title,
        content,
        mediaUri,
        ctaText,
        targetUrl: formattedUrl,
        price: tier.price,
        durationDays: tier.days,
      });
      setTitle('');
      setContent('');
      setTargetUrl('');
      setMediaUri(null);
      setCreateOpen(false);
      Alert.alert('Submitted for Review', 'Your sponsored advert is queued for admin approval.');
    } catch (err) {
      Alert.alert('Error', (err as Error).message || 'Could not submit advert.');
    } finally {
      setSubmitting(false);
    }
  };

  const statusColor = (status: string) => {
    switch (status) {
      case 'active': return colors.emerald;
      case 'approved': return colors.cyan;
      case 'paused': return colors.amber;
      case 'rejected': return colors.rose;
      default: return '#a78bfa';
    }
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={{ padding: 4 }}>
          <Ionicons name="arrow-back" size={20} color={colors.white} />
        </Pressable>
        <Text style={styles.title}>Sponsored Ads Manager</Text>
        <Pressable style={styles.addBtn} onPress={() => setCreateOpen(true)}>
          <Ionicons name="add" size={20} color={colors.white} />
        </Pressable>
      </View>

      <FlatList
        data={ads}
        keyExtractor={(a) => a.id}
        contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + 28 }]}
        ListHeaderComponent={
          <View style={styles.banner}>
            <Ionicons name="megaphone" size={22} color={colors.brandBright} />
            <Text style={styles.bannerText}>
              Create & monitor campaigns natively. Once approved, activate billing securely on the web dashboard.
            </Text>
          </View>
        }
        renderItem={({ item }) => (
          <View style={styles.card}>
            <View style={styles.cardTop}>
              <Text style={styles.adTitle} numberOfLines={1}>{item.title}</Text>
              <View style={[styles.pill, { backgroundColor: `${statusColor(item.status)}22`, borderColor: statusColor(item.status) }]}>
                <Text style={[styles.pillText, { color: statusColor(item.status) }]}>
                  {item.status.toUpperCase()}
                </Text>
              </View>
            </View>
            <Text style={styles.adBody} numberOfLines={3}>{item.content}</Text>
            {Boolean(item.mediaUrl) && (
              <Image source={{ uri: item.mediaUrl }} style={styles.adImg} contentFit="cover" />
            )}

            <View style={styles.metrics}>
              <Text style={styles.metric}>👁 {item.viewsCount || 0} views</Text>
              <Text style={styles.metric}>👆 {item.clicksCount || 0} clicks</Text>
              <Text style={styles.metric}>₦{Number(item.price || 15000).toLocaleString()}</Text>
            </View>

            <View style={styles.actions}>
              {item.status === 'approved' && (
                <Pressable
                  style={styles.payBtn}
                  onPress={() => void Linking.openURL('https://rhockstarconnect.com/employer/ads')}
                >
                  <Ionicons name="open-outline" size={14} color={colors.white} />
                  <Text style={styles.btnText}>Activate on Web</Text>
                </Pressable>
              )}
              {(item.status === 'active' || item.status === 'paused') && (
                <Pressable
                  style={styles.secBtn}
                  onPress={() =>
                    void updateAdCampaignStatus(item.id, item.status === 'active' ? 'paused' : 'active')
                  }
                >
                  <Ionicons
                    name={item.status === 'active' ? 'pause' : 'play'}
                    size={14}
                    color={colors.amber}
                  />
                  <Text style={[styles.btnText, { color: colors.amber }]}>
                    {item.status === 'active' ? 'Pause' : 'Resume'}
                  </Text>
                </Pressable>
              )}
              <Pressable
                style={[styles.secBtn, { borderColor: 'rgba(244,63,94,0.35)' }]}
                onPress={() =>
                  Alert.alert('Delete Campaign?', 'This cannot be undone.', [
                    { text: 'Cancel', style: 'cancel' },
                    { text: 'Delete', style: 'destructive', onPress: () => void deleteAdCampaign(item.id) },
                  ])
                }
              >
                <Ionicons name="trash-outline" size={14} color={colors.rose} />
              </Pressable>
            </View>
          </View>
        )}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="megaphone-outline" size={44} color={colors.textDim} />
            <Text style={styles.emptyTitle}>No ad campaigns yet</Text>
            <Text style={styles.emptySub}>Tap + in the top right to launch your first sponsored advert.</Text>
          </View>
        }
      />

      <Modal visible={createOpen} animationType="slide" transparent>
        <View style={styles.backdrop}>
          <View style={[styles.sheet, { paddingBottom: insets.bottom + 18 }]}>
            <View style={styles.sheetHead}>
              <Text style={styles.sheetTitle}>New Sponsored Advert</Text>
              <Pressable onPress={() => setCreateOpen(false)}>
                <Ionicons name="close" size={22} color={colors.white} />
              </Pressable>
            </View>
            <ScrollView contentContainerStyle={{ gap: 10 }}>
              <TextInput style={styles.input} placeholder="Headline *" placeholderTextColor={colors.textDim} value={title} onChangeText={setTitle} />
              <TextInput style={[styles.input, { minHeight: 74, textAlignVertical: 'top' }]} placeholder="Campaign description *" placeholderTextColor={colors.textDim} value={content} onChangeText={setContent} multiline />
              <TextInput style={styles.input} placeholder="Destination URL (https://...) *" placeholderTextColor={colors.textDim} autoCapitalize="none" value={targetUrl} onChangeText={setTargetUrl} />

              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 7 }}>
                {CTA_LIST.map((c) => (
                  <Pressable key={c} style={[styles.chip, ctaText === c && styles.chipActive]} onPress={() => setCtaText(c)}>
                    <Text style={[styles.chipText, ctaText === c && { color: colors.white }]}>{c}</Text>
                  </Pressable>
                ))}
              </ScrollView>

              <View style={{ flexDirection: 'row', gap: 7 }}>
                {DURATIONS.map((d, i) => (
                  <Pressable key={d.days} style={[styles.durCard, durationIdx === i && styles.durActive]} onPress={() => setDurationIdx(i)}>
                    <Text style={styles.durLbl}>{d.label}</Text>
                    <Text style={styles.durPrice}>₦{d.price.toLocaleString()}</Text>
                  </Pressable>
                ))}
              </View>

              <Pressable style={styles.imgPicker} onPress={() => void pickImage()}>
                <Ionicons name="image-outline" size={18} color={colors.cyan} />
                <Text style={{ color: colors.cyan, fontSize: 13, fontWeight: '700' }}>
                  {mediaUri ? 'Banner Selected ✓ (Tap to change)' : 'Attach Banner Image (Optional)'}
                </Text>
              </Pressable>

              <GradientButton title="Submit for Review" onPress={handleCreate} loading={submitting} />
            </ScrollView>
          </View>
        </View>
      </Modal>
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
  title: { color: colors.white, fontSize: 16.5, fontWeight: '800' },
  addBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: colors.brand,
    alignItems: 'center',
    justifyContent: 'center',
  },
  list: { padding: 14, gap: 10 },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 14,
    backgroundColor: colors.brandSoft,
    borderWidth: 1,
    borderColor: colors.borderBrand,
    marginBottom: 4,
  },
  bannerText: { flex: 1, color: colors.textSecondary, fontSize: 12, lineHeight: 17 },
  card: {
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: 13,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 8,
  },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  adTitle: { color: colors.white, fontSize: 15, fontWeight: '800', flex: 1 },
  pill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, borderWidth: 1 },
  pillText: { fontSize: 10, fontWeight: '800' },
  adBody: { color: colors.textSecondary, fontSize: 13, lineHeight: 18 },
  adImg: { width: '100%', height: 140, borderRadius: 12 },
  metrics: { flexDirection: 'row', justifyContent: 'space-between', paddingTop: 4 },
  metric: { color: colors.textMuted, fontSize: 12, fontWeight: '700' },
  actions: { flexDirection: 'row', gap: 8 },
  payBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: colors.cyan,
  },
  secBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: colors.input,
    borderWidth: 1,
    borderColor: colors.border,
  },
  btnText: { color: colors.white, fontSize: 12, fontWeight: '800' },
  empty: { alignItems: 'center', paddingVertical: 56, gap: 8 },
  emptyTitle: { color: colors.white, fontSize: 16, fontWeight: '800' },
  emptySub: { color: colors.textMuted, fontSize: 13, textAlign: 'center', paddingHorizontal: 28 },
  backdrop: { flex: 1, backgroundColor: 'rgba(2,6,23,0.75)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 18,
    maxHeight: '85%',
    borderTopWidth: 1,
    borderTopColor: colors.borderStrong,
  },
  sheetHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  sheetTitle: { color: colors.white, fontSize: 17, fontWeight: '800' },
  input: {
    backgroundColor: colors.input,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 12,
    color: colors.white,
    fontSize: 14,
  },
  chip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, backgroundColor: colors.input, borderWidth: 1, borderColor: colors.border },
  chipActive: { backgroundColor: colors.brand, borderColor: colors.brandBright },
  chipText: { color: colors.textMuted, fontSize: 12, fontWeight: '700' },
  durCard: { flex: 1, padding: 10, borderRadius: 12, backgroundColor: colors.input, borderWidth: 1, borderColor: colors.border, alignItems: 'center' },
  durActive: { borderColor: colors.cyan, backgroundColor: colors.cyanSoft },
  durLbl: { color: colors.white, fontSize: 12.5, fontWeight: '800' },
  durPrice: { color: colors.textMuted, fontSize: 11, marginTop: 2 },
  imgPicker: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 12,
    backgroundColor: colors.cyanSoft,
    borderWidth: 1,
    borderColor: 'rgba(56,189,248,0.35)',
  },
});
