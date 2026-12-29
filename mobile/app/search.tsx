import { useEffect, useMemo, useState } from 'react';
import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import {
  fetchAllUsers,
  fetchJobs,
  subscribeToFeed,
  type JobListing,
  type Post,
} from '../src/lib/services';
import { useAuthStore, type UserProfile } from '../src/store/useAuthStore';
import { Avatar } from '../src/components/Avatar';
import { PostCard } from '../src/components/PostCard';
import { colors } from '../src/theme/colors';

export default function SearchScreen() {
  const insets = useSafeAreaInsets();
  const { profile } = useAuthStore();
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState<'people' | 'posts' | 'jobs'>('people');
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [posts, setPosts] = useState<Post[]>([]);
  const [jobs, setJobs] = useState<JobListing[]>([]);

  useEffect(() => {
    void fetchAllUsers().then(setUsers);
    void fetchJobs().then(setJobs);
    const unsub = subscribeToFeed(60, setPosts);
    return () => unsub();
  }, []);

  const blocked = useMemo(() => new Set(profile?.blockedUsers || []), [profile?.blockedUsers]);
  const q = query.trim().toLowerCase();

  const peopleResults = useMemo(
    () =>
      users
        .filter((u) => u.uid !== profile?.uid && !blocked.has(u.uid))
        .filter(
          (u) =>
            !q ||
            `${u.fullName || ''} ${u.username || ''} ${u.headline || ''}`
              .toLowerCase()
              .includes(q)
        )
        .slice(0, 40),
    [users, q, profile?.uid, blocked]
  );

  const postResults = useMemo(
    () =>
      posts
        .filter((p) => !blocked.has(p.userId))
        .filter(
          (p) =>
            !q ||
            `${p.content || ''} ${p.user?.name || ''} ${p.user?.handle || ''}`
              .toLowerCase()
              .includes(q)
        )
        .slice(0, 30),
    [posts, q, blocked]
  );

  const jobResults = useMemo(
    () =>
      jobs
        .filter(
          (j) =>
            !q ||
            `${j.title} ${j.company} ${j.location} ${j.description}`
              .toLowerCase()
              .includes(q)
        )
        .slice(0, 30),
    [jobs, q]
  );

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={20} color={colors.white} />
        </Pressable>

        <View style={styles.searchBar}>
          <Ionicons name="search" size={18} color={colors.textDim} />
          <TextInput
            style={styles.input}
            placeholder="Search people, posts, jobs..."
            placeholderTextColor={colors.textDim}
            value={query}
            onChangeText={setQuery}
            autoFocus
            autoCapitalize="none"
          />
          {Boolean(query) && (
            <Pressable onPress={() => setQuery('')}>
              <Ionicons name="close-circle" size={18} color={colors.textMuted} />
            </Pressable>
          )}
        </View>
      </View>

      <View style={styles.tabs}>
        {([
          { id: 'people', label: `People (${peopleResults.length})` },
          { id: 'posts', label: `Posts (${postResults.length})` },
          { id: 'jobs', label: `Jobs (${jobResults.length})` },
        ] as const).map((t) => {
          const active = tab === t.id;
          return (
            <Pressable
              key={t.id}
              onPress={() => setTab(t.id)}
              style={[styles.tabBtn, active && styles.tabActive]}
            >
              <Text style={[styles.tabText, active && { color: colors.white }]}>
                {t.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {tab === 'people' && (
        <FlatList
          data={peopleResults}
          keyExtractor={(u) => u.uid}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => (
            <Pressable
              style={styles.personRow}
              onPress={() => router.push(`/user/${item.uid}`)}
            >
              <Avatar uri={item.avatar} name={item.fullName} size={46} />
              <View style={{ flex: 1 }}>
                <Text style={styles.name} numberOfLines={1}>
                  {item.fullName}
                </Text>
                <Text style={styles.sub} numberOfLines={1}>
                  @{item.username}
                  {item.headline ? ` • ${item.headline}` : ''}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.textDim} />
            </Pressable>
          )}
          ListEmptyComponent={
            <Text style={styles.empty}>No matching members found.</Text>
          }
        />
      )}

      {tab === 'posts' && (
        <FlatList
          data={postResults}
          keyExtractor={(p) => p.id}
          contentContainerStyle={styles.list}
          renderItem={({ item, index }) => <PostCard post={item} index={index} />}
          ListEmptyComponent={
            <Text style={styles.empty}>No matching posts found.</Text>
          }
        />
      )}

      {tab === 'jobs' && (
        <FlatList
          data={jobResults}
          keyExtractor={(j) => j.id}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => (
            <Pressable
              style={styles.personRow}
              onPress={() => router.push('/(tabs)/jobs')}
            >
              <View style={styles.jobIcon}>
                <Ionicons name="briefcase" size={20} color={colors.cyan} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.name} numberOfLines={1}>
                  {item.title}
                </Text>
                <Text style={styles.sub} numberOfLines={1}>
                  {item.company} • {item.location} • {item.type}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.textDim} />
            </Pressable>
          )}
          ListEmptyComponent={
            <Text style={styles.empty}>No matching jobs found.</Text>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  backBtn: { padding: 6 },
  searchBar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.input,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 42,
    borderWidth: 1,
    borderColor: colors.border,
  },
  input: { flex: 1, color: colors.white, fontSize: 14.5 },
  tabs: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    padding: 8,
    gap: 6,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    alignItems: 'center',
    backgroundColor: colors.input,
  },
  tabActive: { backgroundColor: colors.brand },
  tabText: { color: colors.textMuted, fontSize: 12, fontWeight: '700' },
  list: { padding: 14, gap: 10, paddingBottom: 28 },
  personRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 13,
    borderRadius: 16,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  jobIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: colors.cyanSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: { color: colors.white, fontSize: 15, fontWeight: '700' },
  sub: { color: colors.textMuted, fontSize: 12.5, marginTop: 2 },
  empty: { color: colors.textMuted, textAlign: 'center', marginTop: 48, fontSize: 14 },
});
