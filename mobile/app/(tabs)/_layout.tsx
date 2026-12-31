import { Tabs } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { useAuthStore } from '../../src/store/useAuthStore';
import { useChromeStore } from '../../src/store/useChromeStore';
import { AIAssistantFab } from '../../src/components/AIAssistantFab';
import { colors } from '../../src/theme/colors';

function TabIcon({
  name,
  focusedName,
  focused,
  color,
  badge,
}: {
  name: keyof typeof Ionicons.glyphMap;
  focusedName: keyof typeof Ionicons.glyphMap;
  focused: boolean;
  color: string | number | import('react-native').ColorValue;
  badge?: number;
}) {
  return (
    <View style={styles.iconWrap}>
      <Ionicons name={focused ? focusedName : name} size={22} color={color as string} />
      {badge && badge > 0 ? (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{badge > 9 ? '9+' : badge}</Text>
        </View>
      ) : null}
    </View>
  );
}

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  const { profile, unreadMessages, unreadCommunities } = useAuthStore();
  const chromeHidden = useChromeStore((s) => s.hidden);
  const showChrome = useChromeStore((s) => s.show);

  const tabHeight = 60 + Math.max(insets.bottom, 6);
  const isEmployer = profile?.accountType === 'employer';

  return (
    <View style={{ flex: 1 }}>
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: colors.brandBright,
          tabBarInactiveTintColor: colors.textMuted,
          tabBarStyle: {
            backgroundColor: colors.surface,
            borderTopColor: colors.border,
            borderTopWidth: 1,
            height: chromeHidden ? 0 : tabHeight,
            paddingTop: chromeHidden ? 0 : 8,
            paddingBottom: chromeHidden ? 0 : Math.max(insets.bottom, 8),
            opacity: chromeHidden ? 0 : 1,
            overflow: 'hidden',
          },
          tabBarLabelStyle: {
            fontSize: 10.5,
            fontWeight: '700',
            marginTop: 2,
          },
        }}
        screenListeners={{
          tabPress: () => {
            showChrome();
            void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          },
        }}
      >
        <Tabs.Screen
          name="feed"
          options={{
            title: 'Home',
            tabBarIcon: ({ focused, color }) => (
              <TabIcon name="home-outline" focusedName="home" focused={focused} color={color} />
            ),
          }}
        />
        <Tabs.Screen
          name="dating"
          options={{
            title: 'Dating',
            href: isEmployer ? null : undefined,
            tabBarActiveTintColor: colors.rose,
            tabBarIcon: ({ focused, color }) => (
              <TabIcon name="heart-outline" focusedName="heart" focused={focused} color={color} />
            ),
          }}
        />
        <Tabs.Screen
          name="jobs"
          options={{
            title: 'Jobs',
            tabBarActiveTintColor: colors.cyan,
            tabBarIcon: ({ focused, color }) => (
              <TabIcon
                name="briefcase-outline"
                focusedName="briefcase"
                focused={focused}
                color={color}
              />
            ),
          }}
        />
        <Tabs.Screen
          name="messages"
          options={{
            title: 'Messages',
            tabBarIcon: ({ focused, color }) => (
              <TabIcon
                name="chatbubbles-outline"
                focusedName="chatbubbles"
                focused={focused}
                color={color}
                badge={unreadMessages + unreadCommunities}
              />
            ),
          }}
        />
        <Tabs.Screen
          name="profile"
          options={{
            title: 'Profile',
            tabBarIcon: ({ focused, color }) => (
              <TabIcon
                name="person-outline"
                focusedName="person"
                focused={focused}
                color={color}
              />
            ),
          }}
        />
      </Tabs>
      {!chromeHidden && <AIAssistantFab />}
    </View>
  );
}

const styles = StyleSheet.create({
  iconWrap: { alignItems: 'center', justifyContent: 'center', width: 30, height: 24 },
  badge: {
    position: 'absolute',
    top: -4,
    right: -6,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    paddingHorizontal: 3,
    backgroundColor: colors.brand,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: colors.surface,
  },
  badgeText: { color: colors.white, fontSize: 9, fontWeight: '800' },
});
