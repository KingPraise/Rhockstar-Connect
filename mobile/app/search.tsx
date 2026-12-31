import { useEffect, useMemo, useState } from 'react';
import {
  FlatList,
  Pressable,
  ScrollView,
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
  fetchUserConnections,
  getOrCreateChat,
  sendConnectionRequest,
  subscribeToFeed,
  type JobListing,
  type Post,
} from '../src/lib/services';
import { isVerifiedUser } from '../src/lib/age';
import { useAuthStore, type UserProfile } from '../src/store/useAuthStore';
import { Avatar } from '../src/components/Avatar';
import { promptGuestAuth } from '../src/components/AuthRequiredModal';
import { PostCard } from '../src/components/PostCard';
import { showToast } from '../src/components/ToastBanner';
import { colors } from '../src/theme/colors';

const QUICK_CHIPS = ['Engineer', 'Designer', 'Founder', 'Lagos', 'Remote', 'Marketing'];

export default function SearchScreen() {
  const insets = useSafeAreaInsets();
  const { profile } = useAuthStore();
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState<'people' | 'posts' | 'jobs'>('people');
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [posts, setPosts] = useState<Post[]>([]);
  const [jobs, setJobs] = useState<JobListing[]>([]);
  const [connectedSet, setConnectedSet] = useState<Set<string>>(new Set());
  const [pendingSet, setPendingSet] = useState<Set<string>>(new Set());

  useEffect(() => {
    void fetchAllUsers().then(setUsers);
    void fetchJobs().then(setJobs);
    if (profile?.uid) {
      void fetchUserConnections(profile.uid).then((list) => {
        const c = new Set<string>();
        const p = new Set<string>();
        list.forEach((rec) => {
          const other = rec.fromUserId === profile.uid ? rec.toUserId : rec.fromUserId;
          if (rec.status === 'accepted') c.add(other);
          else if (rec.status === 'pending') p.add(other);
        });
        setConnectedSet(c);
        setPendingSet(p);
      });
    }
    const unsub = subscribeToFeed(60, setPosts);
    return () => unsub();
  }, [profile?.uid]);

  const blocked = useMemo(() => new Set(profile?.blockedUsers || []), [profile?.blockedUsers]);
  const q = query.trim().toLowerCase();

  const peopleResults = useMemo(
    () =>
      users
        .filter((u) => u.uid !== profile?.uid && !blocked.has(u.uid) && !u.isBanned)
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

      {!query && (
        <View style={styles.quickWrap}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 7, paddingHorizontal: 12 }}>
            {QUICK_CHIPS.map((c) => (
              <Pressable key={c} style={styles.quickChip} onPress={() => setQuery(c)}>
                <Text style={styles.quickTxt}>#{c}</Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      )}

      <View style={styles.tabs}>
        {(
          [
            { id: 'people', label: `People (${peopleResults.length})` },
            { id: 'posts', label: `Posts (${postResults.length})` },
            { id: 'jobs', label: `Jobs (${jobResults.length})` },
          ] as const
        ).map((t) => {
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
          renderItem={({ item }) => {
            const isConn = connectedSet.has(item.uid);
            const isPend = pendingSet.has(item.uid);
            return (
              <Pressable
                style={styles.personRow}
                onPress={() => router.push(`/user/${item.uid}`)}
              >
                <Avatar uri={item.avatar} name={item.fullName} size={46} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                    <Text style={styles.name} numberOfLines={1}>{item.fullName}</Text>
                    {isVerifiedUser(item) && (
                      <Ionicons
                        name="checkmark-circle"
                        size={13}
                        color={item.subscriptionTier === 'elite' ? colors.amber : colors.cyan}
                      />
                    )}
                  </View>
                  <Text style={styles.sub} numberOfLines={1}>
                    @{item.username}
                    {item.headline ? ` • ${item.headline}` : ''}
                  </Text>
                </View>

                <Pressable
                  style={styles.msgBtn}
                  onPress={async () => {
                    if (!profile) {
                      promptGuestAuth('message members');
                      return;
                    }
                    const chat = await getOrCreateChat(profile.uid, item.uid);
                    router.push(`/chat/${chat.id}`);
                  }}
                >
                  <Ionicons name="chatbubble-outline" size={15} color={colors.cyan} />
                </Pressable>

                {!isConn && (
                  <Pressable
                    style={[styles.connBtn, isPend && { backgroundColor: colors.emeraldSoft }]}
                    disabled={isPend}
                    onPress={async () => {
                      if (!profile) {
                        promptGuestAuth('connect with members');
                        return;
                      }
                      setPendingSet((prev) => new Set(prev).add(item.uid));
                      await sendConnectionRequest(profile, item.uid);
                      showToast('Connection request sent!', 'success');
                    }}
                  >
                    <Text style={[styles.connTxt, isPend && { color: colors.emerald }]}>
                      {isPend ? 'Sent' : 'Connect'}
                    </Text>
                  </Pressable>
                )}
              </Pressable>
            );
          }}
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
              onPress={() => router.push(`/(tabs)/jobs?jobId=${item.id}` as never)}
            >
              <View style={styles.jobIcon}>
                <Ionicons name="briefcase" size={20} color={colors.cyan} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.name} numberOfLines={1}>{item.title}</Text>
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
  quickWrap: {
    paddingVertical: 8,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  quickChip: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  quickTxt: { color: colors.brandBright, fontSize: 12, fontWeight: '700' },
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
    gap: 10,
    padding: 12,
    borderRadius: 16,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  jobIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: colors.cyanSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: { color: colors.white, fontSize: 14.5, fontWeight: '700', flexShrink: 1 },
  sub: { color: colors.textMuted, fontSize: 12, marginTop: 2 },
  msgBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: colors.cyanSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  connBtn: {
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: colors.brand,
  },
  connTxt: { color: colors.white, fontSize: 12, fontWeight: '800' },
  empty: { color: colors.textMuted, textAlign: 'center', marginTop: 48, fontSize: 14 },
});
