import { useEffect, useState } from 'react';
import {
  Alert,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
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
import { useAuthStore, type UserProfile } from '../src/store/useAuthStore';
import { Avatar } from '../src/components/Avatar';
import { colors } from '../src/theme/colors';

export default function NetworkScreen() {
  const insets = useSafeAreaInsets();
  const { profile } = useAuthStore();
  const [tab, setTab] = useState<'discover' | 'requests' | 'connections'>('discover');
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [connections, setConnections] = useState<ConnectionRecord[]>([]);
  const [busyUid, setBusyUid] = useState<string | null>(null);

  const load = async () => {
    if (!profile?.uid) return;
    const [uList, cList] = await Promise.all([
      fetchAllUsers(),
      fetchUserConnections(profile.uid),
    ]);
    const blocked = new Set(profile.blockedUsers || []);
    setUsers(uList.filter((u) => u.uid !== profile.uid && !blocked.has(u.uid)));
    setConnections(cList);
  };

  useEffect(() => {
    void load();
  }, [profile?.uid]);

  const userMap = new Map(users.map((u) => [u.uid, u]));
  const incomingRequests = connections.filter(
    (c) => c.toUserId === profile?.uid && c.status === 'pending'
  );
  const accepted = connections.filter((c) => c.status === 'accepted');
  const relatedIds = new Set<string>();
  connections.forEach((c) => {
    relatedIds.add(c.fromUserId);
    relatedIds.add(c.toUserId);
  });
  const suggested = users.filter((u) => !relatedIds.has(u.uid));

  const handleConnect = async (targetUid: string) => {
    if (!profile || busyUid) return;
    setBusyUid(targetUid);
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    try {
      await sendConnectionRequest(profile, targetUid);
      await load();
      Alert.alert('Request Sent', 'Your connection request has been sent.');
    } catch {
      Alert.alert('Error', 'Could not send request.');
    } finally {
      setBusyUid(null);
    }
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={{ padding: 6 }}>
          <Ionicons name="arrow-back" size={20} color={colors.white} />
        </Pressable>
        <Text style={styles.title}>Network &amp; People</Text>
        <Pressable onPress={() => router.push('/search')} style={{ padding: 6 }}>
          <Ionicons name="search" size={20} color={colors.white} />
        </Pressable>
      </View>

      <View style={styles.tabs}>
        {([
          { id: 'discover', label: 'Suggested' },
          { id: 'requests', label: `Requests (${incomingRequests.length})` },
          { id: 'connections', label: `Connected (${accepted.length})` },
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

      {tab === 'discover' && (
        <FlatList
          data={suggested}
          keyExtractor={(u) => u.uid}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => (
            <Pressable
              style={styles.card}
              onPress={() => router.push(`/user/${item.uid}`)}
            >
              <Avatar uri={item.avatar} name={item.fullName} size={48} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.name} numberOfLines={1}>
                  {item.fullName}
                </Text>
                <Text style={styles.sub} numberOfLines={1}>
                  @{item.username}
                  {item.headline ? ` • ${item.headline}` : ''}
                </Text>
              </View>
              <Pressable
                style={[styles.actionBtn, busyUid === item.uid && { opacity: 0.5 }]}
                onPress={() => handleConnect(item.uid)}
                disabled={busyUid === item.uid}
              >
                <Text style={styles.actionText}>Connect</Text>
              </Pressable>
            </Pressable>
          )}
          ListEmptyComponent={<Text style={styles.empty}>No new suggestions right now.</Text>}
        />
      )}

      {tab === 'requests' && (
        <FlatList
          data={incomingRequests}
          keyExtractor={(c) => c.id}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => {
            const sender = userMap.get(item.fromUserId);
            return (
              <View style={styles.card}>
                <Avatar uri={sender?.avatar} name={sender?.fullName || 'Member'} size={48} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={styles.name} numberOfLines={1}>
                    {sender?.fullName || 'Member'}
                  </Text>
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
                  style={[styles.actionBtn, { backgroundColor: colors.roseSoft }]}
                  onPress={async () => {
                    await declineConnectionRequest(item.id);
                    await load();
                  }}
                >
                  <Ionicons name="close" size={16} color={colors.rose} />
                </Pressable>
              </View>
            );
          }}
          ListEmptyComponent={<Text style={styles.empty}>No pending invitations.</Text>}
        />
      )}

      {tab === 'connections' && (
        <FlatList
          data={accepted}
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
                <Avatar uri={other?.avatar} name={other?.fullName || 'Member'} size={48} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={styles.name} numberOfLines={1}>
                    {other?.fullName || 'Connection'}
                  </Text>
                  <Text style={styles.sub} numberOfLines={1}>
                    @{other?.username || 'member'}
                  </Text>
                </View>
                <Pressable
                  style={[styles.actionBtn, { backgroundColor: colors.cyanSoft }]}
                  onPress={async () => {
                    if (!profile) return;
                    const chat = await getOrCreateChat(profile.uid, otherId);
                    router.push(`/chat/${chat.id}`);
                  }}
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
  tabs: {
    flexDirection: 'row',
    padding: 8,
    gap: 6,
    backgroundColor: colors.surface,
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
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 13,
    borderRadius: 16,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  name: { color: colors.white, fontSize: 14.5, fontWeight: '700' },
  sub: { color: colors.textMuted, fontSize: 12, marginTop: 2 },
  actionBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: colors.brand,
  },
  actionText: { color: colors.white, fontSize: 12, fontWeight: '800' },
  empty: { color: colors.textMuted, textAlign: 'center', marginTop: 48, fontSize: 14 },
});
