import { useEffect, useState } from 'react';
import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import {
  fetchAllUsers,
  fetchCommunities,
  getOrCreateChat,
  subscribeToUserChats,
  type ChatThread,
  type Community,
} from '../../src/lib/services';
import { timeAgo } from '../../src/lib/age';
import { useAuthStore, type UserProfile } from '../../src/store/useAuthStore';
import { BrandHeader } from '../../src/components/BrandHeader';
import { Avatar } from '../../src/components/Avatar';
import { colors } from '../../src/theme/colors';

export default function MessagesScreen() {
  const { profile, setUnreadMessages } = useAuthStore();
  const [tab, setTab] = useState<'dms' | 'communities'>('dms');
  const [chats, setChats] = useState<ChatThread[]>([]);
  const [communities, setCommunities] = useState<Community[]>([]);
  const [usersMap, setUsersMap] = useState<Record<string, UserProfile>>({});
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (!profile?.uid) return;
    const unsub = subscribeToUserChats(profile.uid, (list) => {
      setChats(list);
      const unread = list.reduce(
        (sum, c) => sum + (c.unreadCount?.[profile.uid] || 0),
        0
      );
      setUnreadMessages(unread);
    });
    void fetchAllUsers().then((list) => {
      const map: Record<string, UserProfile> = {};
      list.forEach((u) => {
        map[u.uid] = u;
      });
      setUsersMap(map);
    });
    void fetchCommunities().then(setCommunities);
    return () => unsub();
  }, [profile?.uid]);

  const blocked = new Set(profile?.blockedUsers || []);
  const q = search.trim().toLowerCase();

  const visibleChats = chats.filter((c) => {
    const partnerId = c.participants.find((id) => id !== profile?.uid);
    if (!partnerId || blocked.has(partnerId)) return false;
    if (!q) return true;
    const partner = usersMap[partnerId];
    return `${partner?.fullName || ''} ${partner?.username || ''} ${c.lastMessage || ''}`
      .toLowerCase()
      .includes(q);
  });

  const visibleCommunities = communities.filter((cm) =>
    !q || `${cm.name} ${cm.description || ''}`.toLowerCase().includes(q)
  );

  return (
    <View style={styles.root}>
      <BrandHeader title="Messages" showLogo={false} showCreate={false} />

      <View style={styles.topPanel}>
        <View style={styles.searchBar}>
          <Ionicons name="search" size={18} color={colors.textDim} />
          <TextInput
            style={styles.searchInput}
            placeholder={tab === 'dms' ? 'Search conversations...' : 'Search communities...'}
            placeholderTextColor={colors.textDim}
            value={search}
            onChangeText={setSearch}
          />
        </View>

        <View style={styles.segment}>
          <Pressable
            style={[styles.segBtn, tab === 'dms' && styles.segActive]}
            onPress={() => setTab('dms')}
          >
            <Text style={[styles.segText, tab === 'dms' && { color: colors.white }]}>
              Direct Messages
            </Text>
          </Pressable>
          <Pressable
            style={[styles.segBtn, tab === 'communities' && styles.segActive]}
            onPress={() => setTab('communities')}
          >
            <Text style={[styles.segText, tab === 'communities' && { color: colors.white }]}>
              Communities ({communities.length})
            </Text>
          </Pressable>
        </View>
      </View>

      {tab === 'dms' ? (
        <FlatList
          data={visibleChats}
          keyExtractor={(c) => c.id}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => {
            const partnerId = item.participants.find((id) => id !== profile?.uid) || '';
            const partner = usersMap[partnerId];
            const unread = (profile?.uid && item.unreadCount?.[profile.uid]) || 0;
            return (
              <Pressable
                style={({ pressed }) => [styles.row, pressed && { opacity: 0.78 }]}
                onPress={() => router.push(`/chat/${item.id}`)}
              >
                <Avatar uri={partner?.avatar} name={partner?.fullName || 'Member'} size={50} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <View style={styles.rowTop}>
                    <Text style={styles.name} numberOfLines={1}>
                      {partner?.fullName || 'Conversation'}
                    </Text>
                    <Text style={styles.time}>{timeAgo(item.lastMessageTime)}</Text>
                  </View>
                  <View style={styles.rowBottom}>
                    <Text style={styles.preview} numberOfLines={1}>
                      {item.lastMessage || 'Say hello!'}
                    </Text>
                    {unread > 0 && (
                      <View style={styles.unreadPill}>
                        <Text style={styles.unreadText}>{unread}</Text>
                      </View>
                    )}
                  </View>
                </View>
              </Pressable>
            );
          }}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Ionicons name="chatbubbles-outline" size={44} color={colors.textDim} />
              <Text style={styles.emptyTitle}>No messages yet</Text>
              <Text style={styles.emptySub}>Tap a member on the feed or matches to start chatting.</Text>
            </View>
          }
        />
      ) : (
        <FlatList
          data={visibleCommunities}
          keyExtractor={(c) => c.id}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => (
            <Pressable
              style={({ pressed }) => [styles.row, pressed && { opacity: 0.78 }]}
              onPress={() => router.push(`/community/${item.id}`)}
            >
              <Avatar uri={item.image} name={item.name} size={50} borderColor={colors.brand} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.name} numberOfLines={1}>
                  {item.name}
                </Text>
                <Text style={styles.preview} numberOfLines={1}>
                  {item.lastMessage || item.description || 'Community channel'}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.textDim} />
            </Pressable>
          )}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Ionicons name="people-outline" size={44} color={colors.textDim} />
              <Text style={styles.emptyTitle}>No communities found</Text>
            </View>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  topPanel: {
    backgroundColor: colors.surface,
    padding: 14,
    gap: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  searchBar: {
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
  searchInput: { flex: 1, color: colors.white, fontSize: 14 },
  segment: {
    flexDirection: 'row',
    backgroundColor: colors.input,
    borderRadius: 12,
    padding: 3,
    gap: 3,
  },
  segBtn: { flex: 1, paddingVertical: 8, borderRadius: 9, alignItems: 'center' },
  segActive: { backgroundColor: colors.brand },
  segText: { color: colors.textMuted, fontSize: 12.5, fontWeight: '700' },
  list: { padding: 14, gap: 10 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 18,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  rowTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  rowBottom: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 3 },
  name: { color: colors.white, fontSize: 15, fontWeight: '700', flex: 1, marginRight: 8 },
  time: { color: colors.textDim, fontSize: 11.5 },
  preview: { color: colors.textMuted, fontSize: 13, flex: 1, marginRight: 8 },
  unreadPill: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 6,
    backgroundColor: colors.brand,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unreadText: { color: colors.white, fontSize: 10.5, fontWeight: '800' },
  empty: { alignItems: 'center', paddingVertical: 64, gap: 8 },
  emptyTitle: { color: colors.white, fontSize: 17, fontWeight: '800' },
  emptySub: { color: colors.textMuted, fontSize: 13.5, textAlign: 'center', paddingHorizontal: 28 },
});
