import { useCallback, useEffect, useState } from 'react';
import {
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { subscribeToFeed, type Post } from '../../src/lib/services';
import { useAuthStore } from '../../src/store/useAuthStore';
import { BrandHeader } from '../../src/components/BrandHeader';
import { Avatar } from '../../src/components/Avatar';
import { PostCard } from '../../src/components/PostCard';
import { PostSkeletonList } from '../../src/components/Skeleton';
import { colors } from '../../src/theme/colors';

export default function FeedScreen() {
  const { profile } = useAuthStore();
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [limitCount, setLimitCount] = useState(20);

  useEffect(() => {
    const unsub = subscribeToFeed(limitCount, (next) => {
      setPosts(next);
      setLoading(false);
      setRefreshing(false);
    });
    return () => unsub();
  }, [limitCount]);

  const onRefresh = useCallback(() => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setRefreshing(true);
    setLimitCount((prev) => (prev === 20 ? 21 : 20));
  }, []);

  const blockedSet = new Set(profile?.blockedUsers || []);
  const visiblePosts = posts.filter((p) => !blockedSet.has(p.userId));

  const renderComposerPrompt = () => (
    <Pressable
      style={({ pressed }) => [styles.composerBar, pressed && { opacity: 0.85 }]}
      onPress={() => {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        router.push('/composer');
      }}
    >
      <Avatar uri={profile?.avatar} name={profile?.fullName || 'You'} size={40} />
      <View style={styles.composerPlaceholder}>
        <Text style={styles.composerText} numberOfLines={1}>
          Share an update, {profile?.fullName?.split(' ')[0] || 'Rhockstar'}...
        </Text>
      </View>
      <View style={styles.composerIcon}>
        <Ionicons name="image-outline" size={20} color={colors.emerald} />
      </View>
    </Pressable>
  );

  return (
    <View style={styles.root}>
      <BrandHeader />

      {loading && visiblePosts.length === 0 ? (
        <View style={{ flex: 1, paddingTop: 12 }}>
          <View style={{ paddingHorizontal: 14, marginBottom: 10 }}>{renderComposerPrompt()}</View>
          <PostSkeletonList />
        </View>
      ) : (
        <FlatList
          data={visiblePosts}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          ListHeaderComponent={renderComposerPrompt}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={colors.brandBright}
              colors={[colors.brandBright]}
              progressBackgroundColor={colors.surface}
            />
          }
          onEndReached={() => {
            if (posts.length >= limitCount) {
              setLimitCount((c) => c + 15);
            }
          }}
          onEndReachedThreshold={0.4}
          renderItem={({ item, index }) => <PostCard post={item} index={index} />}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Ionicons name="newspaper-outline" size={44} color={colors.textDim} />
              <Text style={styles.emptyTitle}>Your feed is quiet</Text>
              <Text style={styles.emptySub}>Be the first to share an update with the community.</Text>
            </View>
          }
          showsVerticalScrollIndicator={false}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  list: {
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 24,
    gap: 12,
  },
  composerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.card,
    borderRadius: 18,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  composerPlaceholder: {
    flex: 1,
    backgroundColor: colors.input,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderWidth: 1,
    borderColor: colors.border,
  },
  composerText: {
    color: colors.textMuted,
    fontSize: 13.5,
  },
  composerIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: colors.emeraldSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  empty: {
    alignItems: 'center',
    paddingVertical: 64,
    gap: 8,
  },
  emptyTitle: {
    color: colors.white,
    fontSize: 17,
    fontWeight: '800',
  },
  emptySub: {
    color: colors.textMuted,
    fontSize: 13.5,
    textAlign: 'center',
  },
});
