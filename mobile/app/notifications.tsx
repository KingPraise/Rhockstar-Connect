import { useEffect, useState } from 'react';
import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import {
  markAllNotificationsRead,
  markNotificationRead,
  subscribeToNotifications,
  type AppNotification,
} from '../src/lib/services';
import { resolveNotificationRoute } from '../src/lib/notifications';
import { timeAgo } from '../src/lib/age';
import { useAuthStore } from '../src/store/useAuthStore';
import { Avatar } from '../src/components/Avatar';
import { colors } from '../src/theme/colors';

function iconFor(type: string): { name: keyof typeof Ionicons.glyphMap; color: string } {
  switch (type) {
    case 'match': return { name: 'heart', color: colors.rose };
    case 'like': return { name: 'thumbs-up', color: colors.cyan };
    case 'comment': return { name: 'chatbubble', color: colors.amber };
    case 'message': return { name: 'mail', color: colors.brandBright };
    case 'follow':
    case 'connection': return { name: 'person-add', color: colors.emerald };
    case 'job': return { name: 'briefcase', color: colors.cyan };
    default: return { name: 'notifications', color: colors.brandBright };
  }
}

export default function NotificationsScreen() {
  const insets = useSafeAreaInsets();
  const { profile } = useAuthStore();
  const [items, setItems] = useState<AppNotification[]>([]);

  useEffect(() => {
    if (!profile?.uid) return;
    const unsub = subscribeToNotifications(profile.uid, setItems);
    return () => unsub();
  }, [profile?.uid]);

  const handleOpen = async (item: AppNotification) => {
    if (!item.read) {
      void markNotificationRead(item.id);
    }
    const route = resolveNotificationRoute({
      url: item.link || (item.targetId && (item.type === 'like' || item.type === 'comment' || item.type === 'mention')
        ? `/feed?postId=${item.targetId}`
        : item.type === 'message' && item.targetId
          ? `/messages?chatId=${item.targetId}`
          : item.type === 'follow' && item.senderId
            ? `/profile?uid=${item.senderId}`
            : item.type === 'match'
              ? '/dating'
              : item.type === 'job'
                ? '/jobs'
                : '/feed'),
    });
    router.push(route as never);
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={20} color={colors.white} />
        </Pressable>
        <Text style={styles.title}>Notifications</Text>
        <Pressable
          onPress={() => profile?.uid && void markAllNotificationsRead(profile.uid)}
        >
          <Text style={styles.markAll}>Mark all</Text>
        </Pressable>
      </View>

      <FlatList
        data={items}
        keyExtractor={(n) => n.id}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => {
          const ic = iconFor(item.type);
          return (
            <Pressable
              style={[styles.row, !item.read && styles.unread]}
              onPress={() => handleOpen(item)}
            >
              {item.senderAvatar || item.senderName ? (
                <View style={{ position: 'relative' }}>
                  <Avatar uri={item.senderAvatar} name={item.senderName || 'Member'} size={42} />
                  <View
                    style={{
                      position: 'absolute',
                      right: -2,
                      bottom: -2,
                      width: 19,
                      height: 19,
                      borderRadius: 9.5,
                      backgroundColor: colors.surface,
                      alignItems: 'center',
                      justifyContent: 'center',
                      borderWidth: 1,
                      borderColor: colors.border,
                    }}
                  >
                    <Ionicons name={ic.name} size={11} color={ic.color} />
                  </View>
                </View>
              ) : (
                <View style={[styles.iconBox, { backgroundColor: `${ic.color}20` }]}>
                  <Ionicons name={ic.name} size={18} color={ic.color} />
                </View>
              )}
              <View style={{ flex: 1 }}>
                <Text style={styles.itemTitle}>{item.title}</Text>
                <Text style={styles.itemMsg} numberOfLines={2}>
                  {item.message}
                </Text>
                <Text style={styles.itemTime}>{timeAgo(item.createdAt)}</Text>
              </View>
              {!item.read && <View style={styles.dot} />}
            </Pressable>
          );
        }}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="notifications-off-outline" size={44} color={colors.textDim} />
            <Text style={styles.emptyTitle}>All caught up!</Text>
          </View>
        }
      />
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
  backBtn: { padding: 6 },
  title: { color: colors.white, fontSize: 17, fontWeight: '800' },
  markAll: { color: colors.brandBright, fontSize: 13, fontWeight: '700' },
  list: { padding: 14, gap: 10 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 13,
    borderRadius: 16,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  unread: { borderColor: colors.borderBrand, backgroundColor: 'rgba(139,92,246,0.1)' },
  iconBox: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  itemTitle: { color: colors.white, fontSize: 14, fontWeight: '700' },
  itemMsg: { color: colors.textSecondary, fontSize: 13, marginTop: 2 },
  itemTime: { color: colors.textDim, fontSize: 11, marginTop: 4 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.brandBright },
  empty: { alignItems: 'center', paddingVertical: 80, gap: 10 },
  emptyTitle: { color: colors.textMuted, fontSize: 15, fontWeight: '700' },
});
