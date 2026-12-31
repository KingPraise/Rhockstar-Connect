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
import { CURRENCIES, formatFromNGN, useCurrencyStore } from '../src/lib/currency';
import { useAuthStore } from '../src/store/useAuthStore';
import { Avatar } from '../src/components/Avatar';
import { GradientButton } from '../src/components/GradientButton';
import { VideoPostPlayer } from '../src/components/VideoPostPlayer';
import { colors } from '../src/theme/colors';

const DURATIONS = [
  { days: 1, label: '1 Day', price: 5000 },
  { days: 7, label: '7 Days', price: 15000 },
  { days: 30, label: '30 Days', price: 50000 },
  { days: 365, label: '1 Year', price: 500000 },
];

const CTA_LIST = [
  'Learn More',
  'Sign Up',
  'Shop Now',
  'Contact Us',
  'Apply Now',
  'Join Now',
  'Book Now',
  'Download',
];

export default function EmployerAdsScreen() {
  const insets = useSafeAreaInsets();
  const { profile } = useAuthStore();
  const { currency, setCurrency, hydrate } = useCurrencyStore();
  const [ads, setAds] = useState<Advertisement[]>([]);
  const [createOpen, setCreateOpen] = useState(false);

  const [brandName, setBrandName] = useState(profile?.fullName || '');
  const [brandLogoUri, setBrandLogoUri] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [targetUrl, setTargetUrl] = useState('');
  const [ctaText, setCtaText] = useState(CTA_LIST[0]);
  const [durationIdx, setDurationIdx] = useState(1);
  const [mediaUri, setMediaUri] = useState<string | null>(null);
  const [mediaType, setMediaType] = useState<'image' | 'video'>('image');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    void hydrate();
    if (!profile?.uid) return;
    setBrandName(profile.fullName || profile.username);
    const unsub = subscribeToCompanyAds(profile.uid, setAds);
    return () => unsub();
  }, [profile?.uid]);

  const pickMedia = async (kind: 'image' | 'video' | 'logo') => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return;
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: kind === 'video' ? ['videos'] : ['images'],
      quality: 0.8,
      videoMaxDuration: 120,
    });
    if (!res.canceled && res.assets[0]?.uri) {
      if (kind === 'logo') {
        setBrandLogoUri(res.assets[0].uri);
      } else {
        setMediaUri(res.assets[0].uri);
        setMediaType(kind);
      }
    }
  };

  const handleCreate = async () => {
    if (!profile || !title.trim() || !content.trim() || !targetUrl.trim()) {
      Alert.alert('Missing Fields', 'Please enter headline, body copy, and destination link.');
      return;
    }
    let formattedUrl = targetUrl.trim();
    if (
      !/^https?:\/\//i.test(formattedUrl) &&
      !formattedUrl.startsWith('mailto:') &&
      !formattedUrl.startsWith('tel:')
    ) {
      formattedUrl = `https://${formattedUrl}`;
    }
    const tier = DURATIONS[durationIdx];
    setSubmitting(true);
    try {
      await createNativeAdvertisement({
        companyId: profile.uid,
        companyName: brandName.trim() || profile.fullName || profile.username,
        companyLogo: profile.avatar || '',
        companyLogoUri: brandLogoUri,
        companyEmail: profile.email || '',
        title,
        content,
        mediaUri,
        mediaType,
        ctaText,
        targetUrl: formattedUrl,
        price: tier.price,
        currency,
        durationDays: tier.days,
      });
      setTitle('');
      setContent('');
      setTargetUrl('');
      setMediaUri(null);
      setBrandLogoUri(null);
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

  const totalImpressions = ads.reduce((s, a) => s + Number(a.viewsCount || 0), 0);
  const totalClicks = ads.reduce((s, a) => s + Number(a.clicksCount || 0), 0);
  const ctrPct = totalImpressions > 0 ? ((totalClicks / totalImpressions) * 100).toFixed(2) : '0.00';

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

      {/* Currency Switcher */}
      <View style={styles.currBar}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingHorizontal: 14, paddingVertical: 7 }}>
          {CURRENCIES.map((c) => {
            const active = currency === c.code;
            return (
              <Pressable
                key={c.code}
                style={[styles.chip, active && styles.chipActive]}
                onPress={() => setCurrency(c.code)}
              >
                <Text style={[styles.chipText, active && { color: colors.white }]}>
                  {c.symbol} {c.code}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <FlatList
        data={ads}
        keyExtractor={(a) => a.id}
        contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + 28 }]}
        ListHeaderComponent={
          <View style={{ gap: 10 }}>
            <View style={styles.kpiRow}>
              <View style={styles.kpiCard}>
                <Text style={styles.kpiVal}>{totalImpressions.toLocaleString()}</Text>
                <Text style={styles.kpiLbl}>Impressions</Text>
              </View>
              <View style={styles.kpiCard}>
                <Text style={[styles.kpiVal, { color: colors.cyan }]}>{totalClicks.toLocaleString()}</Text>
                <Text style={styles.kpiLbl}>Clicks</Text>
              </View>
              <View style={styles.kpiCard}>
                <Text style={[styles.kpiVal, { color: colors.emerald }]}>{ctrPct}%</Text>
                <Text style={styles.kpiLbl}>Avg CTR</Text>
              </View>
            </View>

            <View style={styles.banner}>
              <Ionicons name="megaphone" size={20} color={colors.brandBright} />
              <Text style={styles.bannerText}>
                Create photo & video ad campaigns natively. Once approved, activate billing securely on rhockstarconnect.com.
              </Text>
            </View>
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
            {Boolean(item.mediaUrl) &&
              (item.mediaType === 'video' ? (
                <View style={styles.adImg}>
                  <VideoPostPlayer url={item.mediaUrl!} />
                </View>
              ) : (
                <Image source={{ uri: item.mediaUrl }} style={styles.adImg} contentFit="cover" />
              ))}

            <View style={styles.metrics}>
              <Text style={styles.metric}>👁 {item.viewsCount || 0} views</Text>
              <Text style={styles.metric}>👆 {item.clicksCount || 0} clicks</Text>
              <Text style={styles.metric}>{formatFromNGN(Number(item.price || 15000), currency)}</Text>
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

      {/* Create Sponsored Ad Modal with Live Feed Preview */}
      <Modal visible={createOpen} animationType="slide" transparent onRequestClose={() => setCreateOpen(false)}>
        <View style={styles.backdrop}>
          <View style={[styles.sheet, { paddingBottom: insets.bottom + 18 }]}>
            <View style={styles.sheetHead}>
              <Text style={styles.sheetTitle}>New Sponsored Advert</Text>
              <Pressable onPress={() => setCreateOpen(false)}>
                <Ionicons name="close" size={22} color={colors.white} />
              </Pressable>
            </View>
            <ScrollView contentContainerStyle={{ gap: 10 }}>
              <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
                <Pressable onPress={() => void pickMedia('logo')}>
                  <Avatar
                    uri={brandLogoUri || profile?.avatar}
                    name={brandName || 'Brand'}
                    size={46}
                    borderColor={colors.brand}
                  />
                </Pressable>
                <TextInput
                  style={[styles.input, { flex: 1 }]}
                  placeholder="Brand / Advertiser Name *"
                  placeholderTextColor={colors.textDim}
                  value={brandName}
                  onChangeText={setBrandName}
                />
              </View>

              <TextInput style={styles.input} placeholder="Headline *" placeholderTextColor={colors.textDim} value={title} onChangeText={setTitle} />
              <TextInput style={[styles.input, { minHeight: 70, textAlignVertical: 'top' }]} placeholder="Campaign description *" placeholderTextColor={colors.textDim} value={content} onChangeText={setContent} multiline />
              <TextInput style={styles.input} placeholder="Destination URL (https://...) *" placeholderTextColor={colors.textDim} autoCapitalize="none" value={targetUrl} onChangeText={setTargetUrl} />

              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 7 }}>
                {CTA_LIST.map((c) => (
                  <Pressable key={c} style={[styles.chip, ctaText === c && styles.chipActive]} onPress={() => setCtaText(c)}>
                    <Text style={[styles.chipText, ctaText === c && { color: colors.white }]}>{c}</Text>
                  </Pressable>
                ))}
              </ScrollView>

              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7 }}>
                {DURATIONS.map((d, i) => (
                  <Pressable key={d.days} style={[styles.durCard, durationIdx === i && styles.durActive]} onPress={() => setDurationIdx(i)}>
                    <Text style={styles.durLbl}>{d.label}</Text>
                    <Text style={styles.durPrice}>{formatFromNGN(d.price, currency)}</Text>
                  </Pressable>
                ))}
              </View>

              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Pressable style={[styles.imgPicker, { flex: 1 }]} onPress={() => void pickMedia('image')}>
                  <Ionicons name="image-outline" size={17} color={colors.cyan} />
                  <Text style={{ color: colors.cyan, fontSize: 12.5, fontWeight: '700' }}>
                    {mediaUri && mediaType === 'image' ? 'Image ✓' : 'Photo Banner'}
                  </Text>
                </Pressable>
                <Pressable style={[styles.imgPicker, { flex: 1 }]} onPress={() => void pickMedia('video')}>
                  <Ionicons name="videocam-outline" size={17} color={colors.brandBright} />
                  <Text style={{ color: colors.brandBright, fontSize: 12.5, fontWeight: '700' }}>
                    {mediaUri && mediaType === 'video' ? 'Video ✓' : 'Video Ad'}
                  </Text>
                </Pressable>
              </View>

              {/* Live Feed Ad Preview Card */}
              <View style={styles.previewBox}>
                <Text style={{ color: colors.textMuted, fontSize: 10.5, fontWeight: '900', letterSpacing: 0.8 }}>
                  LIVE FEED PREVIEW
                </Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Avatar uri={brandLogoUri || profile?.avatar} name={brandName || 'Brand'} size={30} />
                  <View>
                    <Text style={{ color: colors.white, fontSize: 12.5, fontWeight: '800' }}>
                      {brandName || 'Your Brand'}
                    </Text>
                    <Text style={{ color: colors.brandBright, fontSize: 10, fontWeight: '800' }}>Sponsored</Text>
                  </View>
                </View>
                <Text style={{ color: colors.white, fontSize: 13.5, fontWeight: '800' }}>
                  {title || 'Your Campaign Headline'}
                </Text>
                <Text style={{ color: colors.textSecondary, fontSize: 12 }} numberOfLines={2}>
                  {content || 'Your ad message appears inline every 5 posts on the Rhockstar Feed.'}
                </Text>
                {mediaUri && mediaType === 'image' && (
                  <Image source={{ uri: mediaUri }} style={{ width: '100%', height: 110, borderRadius: 10 }} contentFit="cover" />
                )}
                <View style={{ alignSelf: 'flex-end', backgroundColor: colors.brand, paddingHorizontal: 11, paddingVertical: 6, borderRadius: 8 }}>
                  <Text style={{ color: colors.white, fontSize: 11.5, fontWeight: '800' }}>{ctaText}</Text>
                </View>
              </View>

              <GradientButton title="Submit Campaign for Review" onPress={() => void handleCreate()} loading={submitting} />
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
  addBtn: { width: 34, height: 34, borderRadius: 10, backgroundColor: colors.brand, alignItems: 'center', justifyContent: 'center' },
  currBar: { backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.border },
  list: { padding: 14, gap: 10 },
  kpiRow: { flexDirection: 'row', gap: 8 },
  kpiCard: { flex: 1, backgroundColor: colors.card, borderRadius: 14, padding: 11, alignItems: 'center', borderWidth: 1, borderColor: colors.border },
  kpiVal: { color: colors.white, fontSize: 18, fontWeight: '900' },
  kpiLbl: { color: colors.textMuted, fontSize: 10.5, fontWeight: '700', marginTop: 2 },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 14,
    backgroundColor: colors.brandSoft,
    borderWidth: 1,
    borderColor: colors.borderBrand,
  },
  bannerText: { flex: 1, color: colors.textSecondary, fontSize: 12, lineHeight: 17 },
  card: { backgroundColor: colors.card, borderRadius: 16, padding: 13, borderWidth: 1, borderColor: colors.border, gap: 8 },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  adTitle: { color: colors.white, fontSize: 15, fontWeight: '800', flex: 1 },
  pill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, borderWidth: 1 },
  pillText: { fontSize: 10, fontWeight: '800' },
  adBody: { color: colors.textSecondary, fontSize: 13, lineHeight: 18 },
  adImg: { width: '100%', height: 150, borderRadius: 12, overflow: 'hidden' },
  metrics: { flexDirection: 'row', justifyContent: 'space-between', paddingTop: 4 },
  metric: { color: colors.textMuted, fontSize: 12, fontWeight: '700' },
  actions: { flexDirection: 'row', gap: 8 },
  payBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, backgroundColor: colors.cyan },
  secBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, backgroundColor: colors.input, borderWidth: 1, borderColor: colors.border },
  btnText: { color: colors.white, fontSize: 12, fontWeight: '700' },
  empty: { alignItems: 'center', paddingVertical: 56, gap: 8 },
  emptyTitle: { color: colors.white, fontSize: 16, fontWeight: '800' },
  emptySub: { color: colors.textMuted, fontSize: 12.5, textAlign: 'center' },
  backdrop: { flex: 1, backgroundColor: 'rgba(2,6,23,0.82)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: colors.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 18, maxHeight: '90%', gap: 12 },
  sheetHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sheetTitle: { color: colors.white, fontSize: 17, fontWeight: '800' },
  input: { backgroundColor: colors.input, borderRadius: 12, borderWidth: 1, borderColor: colors.border, padding: 12, color: colors.white, fontSize: 14 },
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: colors.input, borderWidth: 1, borderColor: colors.border },
  chipActive: { backgroundColor: colors.brand, borderColor: colors.brandBright },
  chipText: { color: colors.textMuted, fontSize: 12, fontWeight: '700' },
  durCard: { width: '48%', padding: 10, borderRadius: 12, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, alignItems: 'center' },
  durActive: { borderColor: colors.brandBright, backgroundColor: colors.brandSoft },
  durLbl: { color: colors.textSecondary, fontSize: 11.5, fontWeight: '700' },
  durPrice: { color: colors.white, fontSize: 13.5, fontWeight: '900', marginTop: 2 },
  imgPicker: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, padding: 11, borderRadius: 12, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
  previewBox: { backgroundColor: colors.card, borderRadius: 14, padding: 12, gap: 6, borderWidth: 1, borderColor: colors.borderBrand },
});
