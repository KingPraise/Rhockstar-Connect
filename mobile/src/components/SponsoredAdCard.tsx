import { useEffect, useRef } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { trackAdClick, trackAdImpression, type Advertisement } from '../lib/services';
import { Avatar } from './Avatar';
import { VideoPostPlayer } from './VideoPostPlayer';
import { colors } from '../theme/colors';

export function SponsoredAdCard({ ad }: { ad: Advertisement }) {
  const trackedRef = useRef(false);

  useEffect(() => {
    if (!trackedRef.current && ad.id) {
      trackedRef.current = true;
      void trackAdImpression(ad.id);
    }
  }, [ad.id]);

  const handleOpen = () => {
    void trackAdClick(ad.id);
    if (!ad.targetUrl) return;
    const url = /^https?:\/\//i.test(ad.targetUrl) ? ad.targetUrl : `https://${ad.targetUrl}`;
    void Linking.openURL(url).catch(() => {});
  };

  return (
    <View style={styles.card}>
      <LinearGradient
        colors={['#a855f7', '#d946ef', '#38bdf8']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={styles.topAccent}
      />

      <View style={styles.header}>
        <Avatar uri={ad.companyLogo} name={ad.companyName} size={36} borderColor={colors.brand} />
        <View style={{ flex: 1 }}>
          <Text style={styles.company} numberOfLines={1}>{ad.companyName}</Text>
          <View style={styles.sponsorPill}>
            <Ionicons name="megaphone" size={10} color={colors.brandBright} />
            <Text style={styles.sponsorTxt}>Sponsored</Text>
          </View>
        </View>
      </View>

      <View style={styles.body}>
        <Text style={styles.title}>{ad.title}</Text>
        <Text style={styles.content} numberOfLines={3}>{ad.content}</Text>
      </View>

      {Boolean(ad.mediaUrl) &&
        (ad.mediaType === 'video' || /\.(mp4|mov|webm)(\?|$)/i.test(ad.mediaUrl || '') ? (
          <View style={styles.media}>
            <VideoPostPlayer url={ad.mediaUrl!} />
          </View>
        ) : (
          <Pressable onPress={handleOpen}>
            <Image source={{ uri: ad.mediaUrl }} style={styles.media} contentFit="cover" cachePolicy="memory-disk" />
          </Pressable>
        ))}

      <View style={styles.footer}>
        <Text style={styles.url} numberOfLines={1}>
          {ad.targetUrl?.replace(/^https?:\/\//i, '')}
        </Text>
        <Pressable style={styles.ctaBtn} onPress={handleOpen}>
          <Text style={styles.ctaTxt}>{ad.ctaText || 'Learn More'}</Text>
          <Ionicons name="open-outline" size={13} color={colors.white} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.borderBrand,
    overflow: 'hidden',
  },
  topAccent: { height: 2.5, width: '100%' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 9, padding: 12, paddingBottom: 8 },
  company: { color: colors.white, fontSize: 13.5, fontWeight: '800' },
  sponsorPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-start',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: colors.brandSoft,
    marginTop: 2,
  },
  sponsorTxt: { color: colors.brandBright, fontSize: 10, fontWeight: '800' },
  body: { paddingHorizontal: 12, paddingBottom: 9, gap: 3 },
  title: { color: colors.white, fontSize: 14.5, fontWeight: '800' },
  content: { color: colors.textSecondary, fontSize: 13, lineHeight: 18 },
  media: { width: '100%', height: 195 },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    padding: 11,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  url: { flex: 1, color: colors.textMuted, fontSize: 11.5 },
  ctaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: colors.brand,
  },
  ctaTxt: { color: colors.white, fontSize: 12, fontWeight: '800' },
});
