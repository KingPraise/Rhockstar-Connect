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
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { fetchCompanies } from '../src/lib/services';
import { formatLocation } from '../src/lib/age';
import type { UserProfile } from '../src/store/useAuthStore';
import { Avatar } from '../src/components/Avatar';
import { colors } from '../src/theme/colors';

export default function CompaniesScreen() {
  const insets = useSafeAreaInsets();
  const [companies, setCompanies] = useState<UserProfile[]>([]);
  const [q, setQ] = useState('');

  useEffect(() => {
    void fetchCompanies().then(setCompanies);
  }, []);

  const filtered = companies.filter((c) => {
    if (!q.trim()) return true;
    return `${c.fullName} ${c.username} ${c.headline || ''} ${c.industry || ''}`
      .toLowerCase()
      .includes(q.trim().toLowerCase());
  });

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={{ padding: 4 }}>
          <Ionicons name="arrow-back" size={20} color={colors.white} />
        </Pressable>
        <Text style={styles.title}>Companies Directory</Text>
        <View style={{ width: 28 }} />
      </View>

      <View style={styles.searchWrap}>
        <View style={styles.searchBar}>
          <Ionicons name="search" size={17} color={colors.textDim} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search employers & brands..."
            placeholderTextColor={colors.textDim}
            value={q}
            onChangeText={setQ}
          />
        </View>
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(c) => c.uid}
        contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + 24 }]}
        renderItem={({ item }) => (
          <Pressable
            style={styles.card}
            onPress={() =>
              router.push(
                item.username ? (`/company/${item.username}` as never) : (`/user/${item.uid}` as never)
              )
            }
          >
            <Avatar uri={item.avatar} name={item.fullName} size={46} borderColor={colors.cyan} />
            <View style={{ flex: 1 }}>
              <Text style={styles.name} numberOfLines={1}>{item.fullName}</Text>
              <Text style={styles.sub} numberOfLines={1}>
                {item.headline || `@${item.username}`}
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 3 }}>
                {Boolean(item.industry) && (
                  <Text style={{ color: colors.cyan, fontSize: 11, fontWeight: '800' }}>
                    {item.industry}
                  </Text>
                )}
                {Boolean(item.companySize) && (
                  <Text style={{ color: colors.textMuted, fontSize: 11 }}>
                    • {item.companySize}
                  </Text>
                )}
                {Boolean(formatLocation(item.location)) && (
                  <Text style={styles.loc}>• {formatLocation(item.location)}</Text>
                )}
              </View>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textDim} />
          </Pressable>
        )}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="business-outline" size={40} color={colors.textDim} />
            <Text style={styles.emptyTxt}>No companies found yet.</Text>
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
    paddingVertical: 12,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  title: { color: colors.white, fontSize: 17, fontWeight: '800' },
  searchWrap: { padding: 12, backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.border },
  searchBar: {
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
  list: { padding: 14, gap: 10 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: 13,
    borderWidth: 1,
    borderColor: colors.border,
  },
  name: { color: colors.white, fontSize: 14.5, fontWeight: '800' },
  sub: { color: colors.textSecondary, fontSize: 12.5, marginTop: 2 },
  loc: { color: colors.textMuted, fontSize: 11.5, marginTop: 2 },
  empty: { alignItems: 'center', paddingVertical: 56, gap: 8 },
  emptyTxt: { color: colors.textMuted, fontSize: 13.5 },
});
