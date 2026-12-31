import { useEffect, useRef, useState } from 'react';
import {
  Alert,
  FlatList,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Swipeable, { type SwipeableMethods } from 'react-native-gesture-handler/ReanimatedSwipeable';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { collection, limit, onSnapshot, orderBy, query } from 'firebase/firestore';
import * as Haptics from 'expo-haptics';
import { db } from '../../src/lib/firebase';
import { useGamificationStore } from '../../src/lib/gamification';
import {
  createCommunity,
  deleteChatForUser,
  fetchAllUsers,
  fetchCommunities,
  fetchLeaderboardUsers,
  getOrCreateChat,
  markChatAsUnread,
  subscribeToUserChats,
  toggleArchiveChat,
  type ChatThread,
  type Community,
} from '../../src/lib/services';
import { isUserActuallyOnline, isVerifiedUser, timeAgo } from '../../src/lib/age';
import { useAuthStore, type UserProfile } from '../../src/store/useAuthStore';
import { BrandHeader } from '../../src/components/BrandHeader';
import { Avatar } from '../../src/components/Avatar';
import { GradientButton } from '../../src/components/GradientButton';
import { colors } from '../../src/theme/colors';

type MsgTab = 'dms' | 'communities' | 'leaderboard';

export default function MessagesScreen() {
  const params = useLocalSearchParams<{ tab?: string; createCommunity?: string; category?: string }>();
  const { profile, setUnreadMessages, unreadCommunities } = useAuthStore();
  const setStardomInfoOpen = useGamificationStore((s) => s.setStardomInfoOpen);
  const [tab, setTab] = useState<MsgTab>(
    params.tab === 'communities' ? 'communities' : params.tab === 'leaderboard' ? 'leaderboard' : 'dms'
  );
  const [showArchived, setShowArchived] = useState(false);
  const [chats, setChats] = useState<ChatThread[]>([]);
  const [communities, setCommunities] = useState<Community[]>([]);
  const [leaders, setLeaders] = useState<UserProfile[]>([]);
  const [usersList, setUsersList] = useState<UserProfile[]>([]);
  const [usersMap, setUsersMap] = useState<Record<string, UserProfile>>({});
  const [search, setSearch] = useState('');

  // Modals
  const [newChatOpen, setNewChatOpen] = useState(false);
  const [userSearch, setUserSearch] = useState('');
  const [newCommOpen, setNewCommOpen] = useState(false);
  const [commName, setCommName] = useState('');
  const [commDesc, setCommDesc] = useState('');
  const [commCat, setCommCat] = useState('General');
  const [commAccess, setCommAccess] = useState<'public' | 'private' | 'locked'>('public');
  const [commIcon, setCommIcon] = useState('💬');
  const [commFilter, setCommFilter] = useState<'all' | 'joined' | 'discover'>('all');
  const [commCategory, setCommCategory] = useState('All');
  const [creatingComm, setCreatingComm] = useState(false);

  const openSwipeRef = useRef<SwipeableMethods | null>(null);

  useEffect(() => {
    if (!profile?.uid) return;
    const unsub = subscribeToUserChats(profile.uid, (list) => {
      setChats(list);
      const unread = list.reduce(
        (sum, c) =>
          (c.deletedFor || []).includes(profile.uid)
            ? sum
            : sum + (c.unreadCount?.[profile.uid] || 0),
        0
      );
      setUnreadMessages(unread);
    });
    void fetchAllUsers().then((list) => {
      setUsersList(list);
      const map: Record<string, UserProfile> = {};
      list.forEach((u) => {
        map[u.uid] = u;
      });
      setUsersMap(map);
    });
    void fetchCommunities().then(setCommunities);
    return () => unsub();
  }, [profile?.uid]);

  useEffect(() => {
    if (params.tab === 'communities' || params.tab === 'leaderboard' || params.tab === 'dms') {
      setTab(params.tab);
    }
  }, [params.tab]);

  useEffect(() => {
    if (params.category) {
      setTab('communities');
      setCommCategory(params.category);
    }
  }, [params.category]);

  useEffect(() => {
    if (params.createCommunity === '1') {
      setTab('communities');
      setNewCommOpen(true);
    }
  }, [params.createCommunity]);

  useEffect(() => {
    if (tab !== 'leaderboard') return;
    const unsub = onSnapshot(
      query(collection(db, 'users'), orderBy('stardomXP', 'desc'), limit(25)),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ uid: d.id, ...d.data() }) as UserProfile)
          .filter((u) => !u.isBanned);
        setLeaders(list);
      },
      () => {
        void fetchLeaderboardUsers().then(setLeaders);
      }
    );
    return () => unsub();
  }, [tab]);

  const blocked = new Set(profile?.blockedUsers || []);
  const q = search.trim().toLowerCase();

  const nonDeletedChats = chats.filter((c) => {
    if (!profile?.uid) return false;
    if ((c.deletedFor || []).includes(profile.uid)) return false;
    const partnerId = c.participants.find((id) => id !== profile.uid);
    return Boolean(partnerId && !blocked.has(partnerId));
  });

  const archivedCount = nonDeletedChats.filter(
    (c) => profile?.uid && (c.archivedFor || []).includes(profile.uid)
  ).length;

  const visibleChats = nonDeletedChats.filter((c) => {
    const isArchived = Boolean(profile?.uid && (c.archivedFor || []).includes(profile.uid));
    if (showArchived ? !isArchived : isArchived) return false;
    if (!q) return true;
    const partnerId = c.participants.find((id) => id !== profile?.uid) || '';
    const partner = usersMap[partnerId];
    return `${partner?.fullName || ''} ${partner?.username || ''} ${c.lastMessage || ''}`
      .toLowerCase()
      .includes(q);
  });

  const visibleCommunities = communities.filter((cm) => {
    if (q && !`${cm.name} ${cm.description || ''} ${cm.category || ''}`.toLowerCase().includes(q)) return false;
    const joined = Boolean(profile?.uid && cm.members?.includes(profile.uid));
    if (commFilter === 'joined' && !joined) return false;
    if (commFilter === 'discover' && joined) return false;
    if (commCategory !== 'All' && (cm.category || 'General') !== commCategory) return false;
    return true;
  });
  const categoryList = ['All', ...Array.from(new Set(communities.map((c) => c.category || 'General')))];

  const handleStartChat = async (target: UserProfile) => {
    if (!profile) return;
    setNewChatOpen(false);
    const thread = await getOrCreateChat(profile.uid, target.uid);
    router.push(`/chat/${thread.id}`);
  };

  const handleCreateCommunity = async () => {
    if (!profile || !commName.trim() || creatingComm) return;
    setCreatingComm(true);
    try {
      const created = await createCommunity({
        name: commName,
        description: commDesc,
        category: commCat,
        creatorUid: profile.uid,
        accessType: commAccess,
        icon: commIcon,
      });
      setCommunities((prev) => [created, ...prev]);
      setCommName('');
      setCommDesc('');
      setNewCommOpen(false);
      router.push(`/community/${created.id}`);
    } finally {
      setCreatingComm(false);
    }
  };

  const handleArchiveToggle = (chat: ChatThread) => {
    if (!profile?.uid) return;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const isArchived = (chat.archivedFor || []).includes(profile.uid);
    openSwipeRef.current?.close();
    void toggleArchiveChat(chat.id, profile.uid, !isArchived);
  };

  const handleDeleteChat = (chat: ChatThread) => {
    if (!profile?.uid) return;
    openSwipeRef.current?.close();
    Alert.alert('Delete Conversation?', 'This hides the chat from your inbox until a new message arrives.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
          void deleteChatForUser(chat.id, profile.uid);
        },
      },
    ]);
  };

  const renderRightActions = (chat: ChatThread) => {
    const isArchived = Boolean(profile?.uid && (chat.archivedFor || []).includes(profile.uid));
    return (
      <View style={styles.swipeActions}>
        <Pressable
          style={[styles.swipeBtn, { backgroundColor: '#7c3aed' }]}
          onPress={() => {
            openSwipeRef.current?.close();
            if (profile?.uid) void markChatAsUnread(chat.id, profile.uid);
          }}
        >
          <Ionicons name="mail-unread-outline" size={20} color={colors.white} />
          <Text style={styles.swipeLbl}>Unread</Text>
        </Pressable>
        <Pressable
          style={[styles.swipeBtn, { backgroundColor: '#2563eb' }]}
          onPress={() => handleArchiveToggle(chat)}
        >
          <Ionicons name={isArchived ? 'arrow-undo-outline' : 'archive-outline'} size={20} color={colors.white} />
          <Text style={styles.swipeLbl}>{isArchived ? 'Unarchive' : 'Archive'}</Text>
        </Pressable>
        <Pressable
          style={[styles.swipeBtn, { backgroundColor: colors.rose }]}
          onPress={() => handleDeleteChat(chat)}
        >
          <Ionicons name="trash-outline" size={20} color={colors.white} />
          <Text style={styles.swipeLbl}>Delete</Text>
        </Pressable>
      </View>
    );
  };

  const filteredModalUsers = usersList
    .filter(
      (u) =>
        u.uid !== profile?.uid &&
        !blocked.has(u.uid) &&
        !u.isBanned &&
        (!userSearch.trim() ||
          `${u.fullName} ${u.username}`.toLowerCase().includes(userSearch.trim().toLowerCase()))
    )
    .slice(0, 30);

  return (
    <View style={styles.root}>
      <BrandHeader title="Messages" showLogo={false} showCreate={false} />

      <View style={styles.topPanel}>
        <View style={styles.searchRow}>
          <View style={styles.searchBar}>
            <Ionicons name="search" size={17} color={colors.textDim} />
            <TextInput
              style={styles.searchInput}
              placeholder={
                tab === 'dms'
                  ? 'Search conversations...'
                  : tab === 'communities'
                    ? 'Search communities...'
                    : 'Rankings by Stardom XP'
              }
              placeholderTextColor={colors.textDim}
              value={search}
              onChangeText={setSearch}
              editable={tab !== 'leaderboard'}
            />
          </View>
          {tab === 'dms' && (
            <Pressable style={styles.fabMini} onPress={() => setNewChatOpen(true)}>
              <Ionicons name="create-outline" size={20} color={colors.white} />
            </Pressable>
          )}
          {tab === 'communities' && (
            <Pressable style={styles.fabMini} onPress={() => setNewCommOpen(true)}>
              <Ionicons name="add" size={22} color={colors.white} />
            </Pressable>
          )}
        </View>

        <View style={styles.segment}>
          <Pressable
            style={[styles.segBtn, tab === 'dms' && styles.segActive]}
            onPress={() => setTab('dms')}
          >
            <Text style={[styles.segText, tab === 'dms' && { color: colors.white }]}>
              Chats
            </Text>
          </Pressable>
          <Pressable
            style={[styles.segBtn, tab === 'communities' && styles.segActive]}
            onPress={() => setTab('communities')}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
              <Text style={[styles.segText, tab === 'communities' && { color: colors.white }]}>
                Communities ({communities.length})
              </Text>
              {unreadCommunities > 0 && (
                <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: colors.emerald }} />
              )}
            </View>
          </Pressable>
          <Pressable
            style={[styles.segBtn, tab === 'leaderboard' && styles.segActive]}
            onPress={() => setTab('leaderboard')}
          >
            <Text style={[styles.segText, tab === 'leaderboard' && { color: colors.white }]}>
              Ranks
            </Text>
          </Pressable>
        </View>

        {profile && (
          <Pressable
            onPress={() => setStardomInfoOpen(true)}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              paddingHorizontal: 11,
              paddingVertical: 6,
              borderRadius: 10,
              backgroundColor: 'rgba(139,92,246,0.1)',
              borderWidth: 1,
              borderColor: 'rgba(139,92,246,0.22)',
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Ionicons name="sparkles" size={13} color={colors.amber} />
              <Text style={{ color: colors.white, fontSize: 11.5, fontWeight: '800' }}>
                {(profile.stardomXP || 0).toLocaleString()} XP
              </Text>
              {(profile.streakCount || 0) > 0 && (
                <Text style={{ color: colors.amber, fontSize: 11, fontWeight: '800' }}>
                  • 🔥 {profile.streakCount}d streak
                </Text>
              )}
            </View>
            <Text style={{ color: colors.brandBright, fontSize: 11, fontWeight: '700' }}>How XP works →</Text>
          </Pressable>
        )}

        {tab === 'dms' && (
          <View style={styles.archiveToggleRow}>
            <Pressable
              style={[styles.filterChip, !showArchived && styles.filterChipActive]}
              onPress={() => setShowArchived(false)}
            >
              <Text style={[styles.filterText, !showArchived && { color: colors.white }]}>
                Inbox
              </Text>
            </Pressable>
            <Pressable
              style={[styles.filterChip, showArchived && styles.filterChipActive]}
              onPress={() => setShowArchived(true)}
            >
              <Ionicons
                name="archive-outline"
                size={13}
                color={showArchived ? colors.white : colors.textMuted}
              />
              <Text style={[styles.filterText, showArchived && { color: colors.white }]}>
                Archived ({archivedCount})
              </Text>
            </Pressable>
            <Text style={styles.swipeHint}>Swipe left on chat for options</Text>
          </View>
        )}
      </View>

      {tab === 'dms' && (
        <FlatList
          data={visibleChats}
          keyExtractor={(c) => c.id}
          contentContainerStyle={styles.list}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          removeClippedSubviews={false}
          renderItem={({ item }) => {
            const partnerId = item.participants.find((id) => id !== profile?.uid) || '';
            const partner = usersMap[partnerId];
            const unread = (profile?.uid && item.unreadCount?.[profile.uid]) || 0;
            const actuallyOnline = isUserActuallyOnline(partner);
            return (
              <Swipeable
                ref={(r) => {
                  if (r) openSwipeRef.current = r;
                }}
                renderRightActions={() => renderRightActions(item)}
                overshootRight={false}
                dragOffsetFromRight={-24}
                friction={2}
              >
                <Pressable
                  style={({ pressed }) => [styles.row, pressed && { opacity: 0.85 }]}
                  onPress={() => router.push(`/chat/${item.id}`)}
                >
                  <View>
                    <Avatar uri={partner?.avatar} name={partner?.fullName || 'Member'} size={48} />
                    {actuallyOnline && <View style={styles.onlineDot} />}
                  </View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <View style={styles.rowTop}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, flex: 1, marginRight: 8 }}>
                        <Text style={styles.name} numberOfLines={1}>
                          {partner?.fullName || 'Conversation'}
                        </Text>
                        {isVerifiedUser(partner) && (
                          <Ionicons
                            name="checkmark-circle"
                            size={14}
                            color={partner?.subscriptionTier === 'elite' ? colors.amber : colors.cyan}
                          />
                        )}
                      </View>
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
              </Swipeable>
            );
          }}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Ionicons
                name={showArchived ? 'archive-outline' : 'chatbubbles-outline'}
                size={42}
                color={colors.textDim}
              />
              <Text style={styles.emptyTitle}>
                {showArchived ? 'No archived chats' : 'No messages yet'}
              </Text>
              <Text style={styles.emptySub}>
                {showArchived
                  ? 'Swipe left on any chat to archive it here.'
                  : 'Tap the compose button above to start chatting.'}
              </Text>
            </View>
          }
        />
      )}

      {tab === 'communities' && (
        <FlatList
          data={visibleCommunities}
          keyExtractor={(c) => c.id}
          contentContainerStyle={styles.list}
          ListHeaderComponent={
            <View style={{ gap: 8, marginBottom: 6 }}>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                {(['all', 'joined', 'discover'] as const).map((f) => (
                  <Pressable
                    key={f}
                    style={[styles.filterChip, commFilter === f && styles.filterChipActive]}
                    onPress={() => setCommFilter(f)}
                  >
                    <Text style={[styles.filterText, commFilter === f && { color: colors.white }]}>
                      {f === 'all' ? 'All' : f === 'joined' ? 'Joined' : 'Discover'}
                    </Text>
                  </Pressable>
                ))}
              </View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                {categoryList.map((cat) => (
                  <Pressable
                    key={cat}
                    style={[styles.filterChip, commCategory === cat && styles.filterChipActive]}
                    onPress={() => setCommCategory(cat)}
                  >
                    <Text style={[styles.filterText, commCategory === cat && { color: colors.white }]}>{cat}</Text>
                  </Pressable>
                ))}
              </ScrollView>
            </View>
          }
          renderItem={({ item }) => (
            <Pressable
              style={({ pressed }) => [styles.row, pressed && { opacity: 0.78 }]}
              onPress={() => router.push(`/community/${item.id}`)}
            >
              {item.image ? (
                <Avatar uri={item.image} name={item.name} size={48} borderColor={colors.brand} />
              ) : (
                <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: colors.brandSoft, alignItems: 'center', justifyContent: 'center' }}>
                  <Text style={{ fontSize: 22 }}>{item.icon || '💬'}</Text>
                </View>
              )}
              <View style={{ flex: 1, minWidth: 0 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                  <Text style={styles.name} numberOfLines={1}>{item.name}</Text>
                  {item.accessType && item.accessType !== 'public' && (
                    <Ionicons name="lock-closed" size={12} color={colors.amber} />
                  )}
                </View>
                <Text style={styles.preview} numberOfLines={1}>
                  {item.lastMessage || item.description || 'Community channel'}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.textDim} />
            </Pressable>
          )}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Ionicons name="people-outline" size={42} color={colors.textDim} />
              <Text style={styles.emptyTitle}>No communities found</Text>
              <Text style={styles.emptySub}>Tap + above to create a community channel.</Text>
            </View>
          }
        />
      )}

      {tab === 'leaderboard' && (
        <FlatList
          data={leaders.slice(3)}
          keyExtractor={(u) => u.uid}
          contentContainerStyle={styles.list}
          ListHeaderComponent={
            <View style={{ gap: 12, marginBottom: 6 }}>
              <Pressable
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: 11,
                  borderRadius: 14,
                  backgroundColor: colors.brandSoft,
                  borderWidth: 1,
                  borderColor: colors.borderBrand,
                }}
                onPress={() => setStardomInfoOpen(true)}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Ionicons name="sparkles" size={16} color={colors.amber} />
                  <Text style={{ color: colors.white, fontSize: 13, fontWeight: '800' }}>
                    How Stardom XP & Streak Multipliers Work
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={16} color={colors.brandBright} />
              </Pressable>

              {leaders.length > 0 && (
                <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>
                  {[leaders[1], leaders[0], leaders[2]].map((podiumUser, slotIdx) => {
                    if (!podiumUser) return <View key={`empty_${slotIdx}`} style={{ flex: 1 }} />;
                    const rankPos = slotIdx === 1 ? 1 : slotIdx === 0 ? 2 : 3;
                    const accent =
                      rankPos === 1 ? colors.amber : rankPos === 2 ? '#cbd5e1' : '#fb923c';
                    return (
                      <Pressable
                        key={podiumUser.uid}
                        style={{
                          flex: 1,
                          alignItems: 'center',
                          padding: 11,
                          paddingTop: rankPos === 1 ? 16 : 11,
                          borderRadius: 16,
                          backgroundColor: colors.card,
                          borderWidth: 1.5,
                          borderColor: `${accent}77`,
                          gap: 4,
                        }}
                        onPress={() => router.push(`/user/${podiumUser.uid}`)}
                      >
                        <Text style={{ color: accent, fontSize: 12, fontWeight: '900' }}>
                          {rankPos === 1 ? '👑 #1' : `#${rankPos}`}
                        </Text>
                        <Avatar
                          uri={podiumUser.avatar}
                          name={podiumUser.fullName}
                          size={rankPos === 1 ? 52 : 44}
                          borderColor={accent}
                        />
                        <Text style={{ color: colors.white, fontSize: 12, fontWeight: '800' }} numberOfLines={1}>
                          {podiumUser.fullName}
                        </Text>
                        <Text style={{ color: accent, fontSize: 11.5, fontWeight: '900' }}>
                          {Number(podiumUser.stardomXP || 0)} XP
                        </Text>
                        {Number(podiumUser.streakCount || 0) > 0 && (
                          <Text style={{ color: colors.amber, fontSize: 10.5, fontWeight: '700' }}>
                            🔥 {podiumUser.streakCount}d
                          </Text>
                        )}
                      </Pressable>
                    );
                  })}
                </View>
              )}
            </View>
          }
          renderItem={({ item, index }) => {
            const rankNum = index + 4;
            return (
              <Pressable
                style={styles.row}
                onPress={() => router.push(`/user/${item.uid}`)}
              >
                <View style={styles.rankBadge}>
                  <Text style={styles.rankNum}>{rankNum}</Text>
                </View>
                <Avatar uri={item.avatar} name={item.fullName} size={44} />
                <View style={{ flex: 1 }}>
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
                  <Text style={styles.preview}>
                    @{item.username} • {item.stardomRank || 'Rookie'}
                    {Number(item.streakCount || 0) > 0 ? ` • 🔥 ${item.streakCount}d` : ''}
                  </Text>
                </View>
                <View style={styles.xpPill}>
                  <Ionicons name="flash" size={12} color={colors.amber} />
                  <Text style={styles.xpText}>{Number(item.stardomXP || 0)} XP</Text>
                </View>
              </Pressable>
            );
          }}
          ListEmptyComponent={
            leaders.length === 0 ? (
              <View style={styles.empty}>
                <Ionicons name="trophy-outline" size={42} color={colors.textDim} />
                <Text style={styles.emptyTitle}>Loading Stardom Leaderboard...</Text>
              </View>
            ) : undefined
          }
        />
      )}

      {/* New Chat Modal */}
      <Modal visible={newChatOpen} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHead}>
              <Text style={styles.modalTitle}>Start New Chat</Text>
              <Pressable onPress={() => setNewChatOpen(false)}>
                <Ionicons name="close" size={22} color={colors.white} />
              </Pressable>
            </View>
            <View style={styles.searchBar}>
              <Ionicons name="search" size={17} color={colors.textDim} />
              <TextInput
                style={styles.searchInput}
                placeholder="Search members..."
                placeholderTextColor={colors.textDim}
                value={userSearch}
                onChangeText={setUserSearch}
                autoFocus
              />
            </View>
            <FlatList
              data={filteredModalUsers}
              keyExtractor={(u) => u.uid}
              style={{ maxHeight: 360, marginTop: 10 }}
              renderItem={({ item }) => (
                <Pressable style={styles.modalUserRow} onPress={() => void handleStartChat(item)}>
                  <Avatar uri={item.avatar} name={item.fullName} size={40} />
                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                      <Text style={styles.name}>{item.fullName}</Text>
                      {isVerifiedUser(item) && (
                        <Ionicons
                          name="checkmark-circle"
                          size={13}
                          color={item.subscriptionTier === 'elite' ? colors.amber : colors.cyan}
                        />
                      )}
                    </View>
                    <Text style={styles.preview}>@{item.username}</Text>
                  </View>
                  <Ionicons name="chatbubble-ellipses-outline" size={18} color={colors.brandBright} />
                </Pressable>
              )}
            />
          </View>
        </View>
      </Modal>

      {/* Create Community Modal */}
      <Modal visible={newCommOpen} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHead}>
              <Text style={styles.modalTitle}>Create Community</Text>
              <Pressable onPress={() => setNewCommOpen(false)}>
                <Ionicons name="close" size={22} color={colors.white} />
              </Pressable>
            </View>
            <TextInput
              style={styles.modalInput}
              placeholder="Community name (e.g. Lagos Tech Founders)"
              placeholderTextColor={colors.textDim}
              value={commName}
              onChangeText={setCommName}
            />
            <TextInput
              style={styles.modalInput}
              placeholder="Category (Tech, Music, Business, Careers...)"
              placeholderTextColor={colors.textDim}
              value={commCat}
              onChangeText={setCommCat}
            />
            <TextInput
              style={[styles.modalInput, { minHeight: 80, textAlignVertical: 'top' }]}
              placeholder="What is this community about?"
              placeholderTextColor={colors.textDim}
              value={commDesc}
              onChangeText={setCommDesc}
              multiline
            />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 7 }}>
              {['💬', '⚽', '💼', '💻', '🚗', '🎓', '❤️', '🎵', '🍔', '🌍'].map((em) => (
                <Pressable
                  key={em}
                  onPress={() => setCommIcon(em)}
                  style={[styles.filterChip, commIcon === em && styles.filterChipActive]}
                >
                  <Text style={{ fontSize: 18 }}>{em}</Text>
                </Pressable>
              ))}
            </ScrollView>
            <View style={{ flexDirection: 'row', gap: 7 }}>
              {(['public', 'private', 'locked'] as const).map((a) => (
                <Pressable
                  key={a}
                  onPress={() => setCommAccess(a)}
                  style={[styles.filterChip, { flex: 1, alignItems: 'center' }, commAccess === a && styles.filterChipActive]}
                >
                  <Text style={[styles.filterText, commAccess === a && { color: colors.white }]}>
                    {a === 'public' ? '🌐 Public' : a === 'private' ? '🔒 Private' : '🛑 Locked'}
                  </Text>
                </Pressable>
              ))}
            </View>
            <GradientButton
              title="Create Community"
              onPress={handleCreateCommunity}
              loading={creatingComm}
              disabled={!commName.trim()}
            />
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  topPanel: {
    backgroundColor: colors.surface,
    padding: 12,
    gap: 9,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  searchBar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.input,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 40,
    borderWidth: 1,
    borderColor: colors.border,
  },
  searchInput: { flex: 1, color: colors.white, fontSize: 13.5 },
  fabMini: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.brand,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segment: {
    flexDirection: 'row',
    backgroundColor: colors.input,
    borderRadius: 12,
    padding: 3,
    gap: 3,
  },
  segBtn: { flex: 1, paddingVertical: 7, borderRadius: 9, alignItems: 'center' },
  segActive: { backgroundColor: colors.brand },
  segText: { color: colors.textMuted, fontSize: 12, fontWeight: '700' },
  archiveToggleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: colors.input,
    borderWidth: 1,
    borderColor: colors.border,
  },
  filterChipActive: { backgroundColor: colors.brandSoft, borderColor: colors.brandBright },
  filterText: { color: colors.textMuted, fontSize: 11.5, fontWeight: '700' },
  swipeHint: { color: colors.textDim, fontSize: 10.5, marginLeft: 'auto' },
  list: { padding: 12, gap: 9, paddingBottom: 92 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    padding: 11,
    borderRadius: 16,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  onlineDot: {
    position: 'absolute',
    right: 1,
    bottom: 1,
    width: 11,
    height: 11,
    borderRadius: 5.5,
    backgroundColor: colors.emerald,
    borderWidth: 2,
    borderColor: colors.card,
  },
  swipeActions: { flexDirection: 'row', alignItems: 'stretch', gap: 6, marginLeft: 8 },
  swipeBtn: {
    width: 72,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  swipeLbl: { color: colors.white, fontSize: 10.5, fontWeight: '800' },
  rowTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  rowBottom: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 2 },
  name: { color: colors.white, fontSize: 14, fontWeight: '700', flex: 1, marginRight: 8 },
  time: { color: colors.textDim, fontSize: 11 },
  preview: { color: colors.textMuted, fontSize: 12.5, flex: 1, marginRight: 8 },
  unreadPill: {
    minWidth: 19,
    height: 19,
    borderRadius: 9.5,
    paddingHorizontal: 5,
    backgroundColor: colors.brand,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unreadText: { color: colors.white, fontSize: 10, fontWeight: '800' },
  rankBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.input,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rankNum: { color: colors.white, fontSize: 12, fontWeight: '900' },
  xpPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: colors.amberSoft,
  },
  xpText: { color: colors.amber, fontSize: 11, fontWeight: '800' },
  empty: { alignItems: 'center', paddingVertical: 56, gap: 7 },
  emptyTitle: { color: colors.white, fontSize: 16, fontWeight: '800' },
  emptySub: { color: colors.textMuted, fontSize: 13, textAlign: 'center', paddingHorizontal: 28 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(2,6,23,0.78)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 18,
    gap: 12,
    borderTopWidth: 1,
    borderTopColor: colors.borderStrong,
  },
  modalHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  modalTitle: { color: colors.white, fontSize: 17, fontWeight: '800' },
  modalInput: {
    backgroundColor: colors.input,
    borderRadius: 12,
    padding: 12,
    color: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    fontSize: 14,
  },
  modalUserRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
});
