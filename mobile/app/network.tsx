import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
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
import { router, useLocalSearchParams } from 'expo-router';
import * as Haptics from 'expo-haptics';
import {
  acceptConnectionRequest,
  declineConnectionRequest,
  fetchAllUsers,
  fetchUserConnections,
  getOrCreateChat,
  sendConnectionRequest,
  type ConnectionRecord,
} from '../src/lib/services';
import { getProfileViewsCount, isVerifiedUser } from '../src/lib/age';
import { useAuthStore, type UserProfile } from '../src/store/useAuthStore';
import { Avatar } from '../src/components/Avatar';
import { promptPremiumLock } from '../src/components/PremiumLockModal';
import { showToast } from '../src/components/ToastBanner';
import { colors } from '../src/theme/colors';

type NetTab = 'discover' | 'requests' | 'sent' | 'connections';
type PremFilter = 'verified' | 'executive' | 'topViews' | null;

export default function NetworkScreen() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ tab?: string; highlight?: string }>();
  const { profile } = useAuthStore();
  const [tab, setTab] = useState<NetTab>('discover');
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [connections, setConnections] = useState<ConnectionRecord[]>([]);
  const [busyUid, setBusyUid] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [premFilter, setPremFilter] = useState<PremFilter>(null);

  const isPaid =
    profile?.role === 'admin' ||
    profile?.subscriptionTier === 'pro' ||
    profile?.subscriptionTier === 'elite';

  useEffect(() => {
    if (params.tab === 'invitations' || params.tab === 'requests') setTab('requests');
    else if (params.tab === 'sent') setTab('sent');
    else if (params.tab === 'connections') setTab('connections');
  }, [params.tab]);

  const load = async () => {
    if (!profile?.uid) return;
    const [uList, cList] = await Promise.all([
      fetchAllUsers(),
      fetchUserConnections(profile.uid),
    ]);
    const blocked = new Set(profile.blockedUsers || []);
    setUsers(uList.filter((u) => u.uid !== profile.uid && !blocked.has(u.uid) && !u.isBanned));
    setConnections(cList);
  };

  useEffect(() => {
    void load();
  }, [profile?.uid]);

  const userMap = useMemo(() => new Map(users.map((u) => [u.uid, u])), [users]);
  const incomingRequests = connections.filter(
    (c) => c.toUserId === profile?.uid && c.status === 'pending'
  );
  const sentRequests = connections.filter(
    (c) => c.fromUserId === profile?.uid && c.status === 'pending'
  );
  const accepted = connections.filter((c) => c.status === 'accepted');

  const q = search.trim().toLowerCase();
  const matchQuery = (u?: UserProfile) =>
    !q ||
    `${u?.fullName || ''} ${u?.username || ''} ${u?.headline || ''}`
      .toLowerCase()
      .includes(q);

  const suggested = useMemo(() => {
    const relatedIds = new Set<string>();
    connections.forEach((c) => {
      if (c.status === 'accepted' || c.status === 'pending') {
        relatedIds.add(c.fromUserId);
        relatedIds.add(c.toUserId);
      }
    });
    let list = users.filter((u) => !relatedIds.has(u.uid) && matchQuery(u));
    if (premFilter === 'verified') {
      list = list.filter((u) => isVerifiedUser(u));
    } else if (premFilter === 'executive') {
      list = list.filter((u) =>
        /\b(senior|lead|founder|ceo|cto|director|head|vp|executive|manager)\b/i.test(
          `${u.headline || ''} ${u.professionalCategory || ''}`
        )
      );
    } else if (premFilter === 'topViews') {
      list = [...list].sort((a, b) => getProfileViewsCount(b) - getProfileViewsCount(a));
    }
    return list;
  }, [users, connections, q, premFilter]);

  const handleConnect = async (targetUid: string) => {
    if (!profile || busyUid) return;
    setBusyUid(targetUid);
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    try {
      const res = await sendConnectionRequest(profile, targetUid);
      if (res.success) {
        await load();
        showToast('Connection request sent!', 'success');
      } else if (res.error) {
        Alert.alert('Connection', res.error);
      }
    } catch {
      Alert.alert('Error', 'Could not send request.');
    } finally {
      setBusyUid(null);
    }
  };

  const openChat = async (targetUid: string) => {
    if (!profile) return;
    const chat = await getOrCreateChat(profile.uid, targetUid);
    router.push(`/chat/${chat.id}`);
  };

  const togglePremiumFilter = (f: Exclude<PremFilter, null>) => {
    if (!isPaid) {
      promptPremiumLock(
        'Premium Network Filters',
        'Filter members by Verified Badges, Senior & Executive Roles, and Top Profile Views with Rhockstar Pro or Elite.'
      );
      return;
    }
    setPremFilter((curr) => (curr === f ? null : f));
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={{ padding: 6 }}>
          <Ionicons name="arrow-back" size={20} color={colors.white} />
        </Pressable>
        <Text style={styles.title}>Network & People</Text>
        <Pressable onPress={() => void load()} style={{ padding: 6 }}>
          <Ionicons name="refresh" size={19} color={colors.brandBright} />
        </Pressable>
      </View>

      {/* Inline Search + 3 Premium Filters */}
      <View style={styles.filterArea}>
        <View style={styles.searchWrap}>
          <Ionicons name="search" size={16} color={colors.textDim} />
          <TextInput
            style={styles.searchInput}
            placeholder="Filter people by name, @handle, or role..."
            placeholderTextColor={colors.textDim}
            value={search}
            onChangeText={setSearch}
          />
          {Boolean(search) && (
            <Pressable onPress={() => setSearch('')}>
              <Ionicons name="close-circle" size={16} color={colors.textMuted} />
            </Pressable>
          )}
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 7 }}>
          {(
            [
              { id: 'verified', label: 'Verified Only', icon: 'checkmark-circle' },
              { id: 'executive', label: 'Senior & Executive', icon: 'briefcase' },
              { id: 'topViews', label: 'Highest Views', icon: 'trending-up' },
            ] as const
          ).map((pf) => {
            const active = premFilter === pf.id;
            return (
              <Pressable
                key={pf.id}
                style={[styles.premChip, active && styles.premChipActive]}
                onPress={() => togglePremiumFilter(pf.id)}
              >
                <Ionicons
                  name={!isPaid ? 'lock-closed' : pf.icon}
                  size={12}
                  color={active ? colors.white : colors.amber}
                />
                <Text style={[styles.premTxt, active && { color: colors.white }]}>{pf.label}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <View style={styles.tabs}>
        {(
          [
            { id: 'discover', label: 'Discover' },
            { id: 'requests', label: `Invites (${incomingRequests.length})` },
            { id: 'sent', label: `Sent (${sentRequests.length})` },
            { id: 'connections', label: `Network (${accepted.length})` },
          ] as const
        ).map((t) => {
          const active = tab === t.id;
          return (
            <Pressable
              key={t.id}
              onPress={() => setTab(t.id)}
              style={[styles.tabBtn, active && styles.tabActive]}
            >
              <Text style={[styles.tabText, active && { color: colors.white }]} numberOfLines={1}>
                {t.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {tab === 'discover' && (
        <FlatList
          data={suggested}
          keyExtractor={(u) => u.uid}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => (
            <Pressable
              style={[
                styles.card,
                params.highlight === item.uid && { borderColor: colors.brandBright },
              ]}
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
                style={[styles.iconPill, { backgroundColor: colors.cyanSoft }]}
                onPress={() => void openChat(item.uid)}
              >
                <Ionicons name="chatbubble-outline" size={15} color={colors.cyan} />
              </Pressable>
              <Pressable
                style={[styles.actionBtn, busyUid === item.uid && { opacity: 0.5 }]}
                onPress={() => void handleConnect(item.uid)}
                disabled={busyUid === item.uid}
              >
                <Text style={styles.actionText}>Connect</Text>
              </Pressable>
            </Pressable>
          )}
          ListEmptyComponent={<Text style={styles.empty}>No matching members found.</Text>}
        />
      )}

      {tab === 'requests' && (
        <FlatList
          data={incomingRequests.filter((c) => matchQuery(userMap.get(c.fromUserId)))}
          keyExtractor={(c) => c.id}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => {
            const sender = userMap.get(item.fromUserId);
            return (
              <Pressable
                style={[
                  styles.card,
                  params.highlight === item.fromUserId && { borderColor: colors.brandBright },
                ]}
                onPress={() => router.push(`/user/${item.fromUserId}`)}
              >
                <Avatar uri={sender?.avatar} name={sender?.fullName || 'Member'} size={46} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                    <Text style={styles.name} numberOfLines={1}>
                      {sender?.fullName || 'Member'}
                    </Text>
                    {sender && isVerifiedUser(sender) && (
                      <Ionicons
                        name="checkmark-circle"
                        size={13}
                        color={sender.subscriptionTier === 'elite' ? colors.amber : colors.cyan}
                      />
                    )}
                  </View>
                  <Text style={styles.sub} numberOfLines={1}>
                    @{sender?.username || 'member'}
                  </Text>
                </View>
                <Pressable
                  style={styles.actionBtn}
                  onPress={async () => {
                    if (!profile) return;
                    await acceptConnectionRequest(item.id, profile, item.fromUserId);
                    await load();
                  }}
                >
                  <Text style={styles.actionText}>Accept</Text>
                </Pressable>
                <Pressable
                  style={[styles.iconPill, { backgroundColor: colors.roseSoft }]}
                  onPress={async () => {
                    await declineConnectionRequest(item.id);
                    await load();
                  }}
                >
                  <Ionicons name="close" size={16} color={colors.rose} />
                </Pressable>
              </Pressable>
            );
          }}
          ListEmptyComponent={<Text style={styles.empty}>No pending invitations.</Text>}
        />
      )}

      {tab === 'sent' && (
        <FlatList
          data={sentRequests.filter((c) => matchQuery(userMap.get(c.toUserId)))}
          keyExtractor={(c) => c.id}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => {
            const recipient = userMap.get(item.toUserId);
            return (
              <Pressable
                style={styles.card}
                onPress={() => router.push(`/user/${item.toUserId}`)}
              >
                <Avatar uri={recipient?.avatar} name={recipient?.fullName || 'Member'} size={46} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={styles.name} numberOfLines={1}>
                    {recipient?.fullName || 'Member'}
                  </Text>
                  <Text style={styles.sub} numberOfLines={1}>
                    @{recipient?.username || 'member'} • Sent invitation
                  </Text>
                </View>
                <Pressable
                  style={[styles.actionBtn, { backgroundColor: colors.roseSoft }]}
                  onPress={async () => {
                    await declineConnectionRequest(item.id);
                    showToast('Connection request cancelled.', 'info');
                    await load();
                  }}
                >
                  <Text style={[styles.actionText, { color: colors.rose }]}>Cancel</Text>
                </Pressable>
              </Pressable>
            );
          }}
          ListEmptyComponent={<Text style={styles.empty}>No outgoing sent requests.</Text>}
        />
      )}

      {tab === 'connections' && (
        <FlatList
          data={accepted.filter((c) => {
            const otherId = c.fromUserId === profile?.uid ? c.toUserId : c.fromUserId;
            return matchQuery(userMap.get(otherId));
          })}
          keyExtractor={(c) => c.id}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => {
            const otherId = item.fromUserId === profile?.uid ? item.toUserId : item.fromUserId;
            const other = userMap.get(otherId);
            return (
              <Pressable
                style={styles.card}
                onPress={() => router.push(`/user/${otherId}`)}
              >
                <Avatar uri={other?.avatar} name={other?.fullName || 'Member'} size={46} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                    <Text style={styles.name} numberOfLines={1}>
                      {other?.fullName || 'Connection'}
                    </Text>
                    {other && isVerifiedUser(other) && (
                      <Ionicons
                        name="checkmark-circle"
                        size={13}
                        color={other.subscriptionTier === 'elite' ? colors.amber : colors.cyan}
                      />
                    )}
                  </View>
                  <Text style={styles.sub} numberOfLines={1}>
                    @{other?.username || 'member'}
                  </Text>
                </View>
                <Pressable
                  style={[styles.iconPill, { backgroundColor: colors.cyanSoft }]}
                  onPress={() => void openChat(otherId)}
                >
                  <Ionicons name="chatbubble" size={15} color={colors.cyan} />
                </Pressable>
              </Pressable>
            );
          }}
          ListEmptyComponent={<Text style={styles.empty}>No connections yet.</Text>}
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
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 11,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  title: { color: colors.white, fontSize: 17, fontWeight: '800' },
  filterArea: {
    paddingHorizontal: 12,
    paddingVertical: 9,
    gap: 8,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.input,
    borderRadius: 11,
    paddingHorizontal: 11,
    height: 38,
    borderWidth: 1,
    borderColor: colors.border,
  },
  searchInput: { flex: 1, color: colors.white, fontSize: 13.5 },
  premChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(245,158,11,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(245,158,11,0.32)',
  },
  premChipActive: { backgroundColor: colors.brand, borderColor: colors.brandBright },
  premTxt: { color: colors.amber, fontSize: 11.5, fontWeight: '800' },
  tabs: {
    flexDirection: 'row',
    padding: 8,
    gap: 5,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 4,
    borderRadius: 10,
    alignItems: 'center',
    backgroundColor: colors.input,
  },
  tabActive: { backgroundColor: colors.brand },
  tabText: { color: colors.textMuted, fontSize: 11, fontWeight: '800' },
  list: { padding: 14, gap: 10, paddingBottom: 28 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    padding: 12,
    borderRadius: 16,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  name: { color: colors.white, fontSize: 14, fontWeight: '700', flexShrink: 1 },
  sub: { color: colors.textMuted, fontSize: 12, marginTop: 2 },
  iconPill: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionBtn: {
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: colors.brand,
  },
  actionText: { color: colors.white, fontSize: 12, fontWeight: '800' },
  empty: { color: colors.textMuted, textAlign: 'center', marginTop: 48, fontSize: 14 },
});
