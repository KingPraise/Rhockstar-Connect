import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { colors } from '../theme/colors';

interface AvatarProps {
  uri?: string;
  name?: string;
  size?: number;
  borderColor?: string;
}

const PALETTE = ['#7c3aed', '#2563eb', '#059669', '#db2777', '#d97706', '#0891b2'];

export function Avatar({ uri, name = 'U', size = 40, borderColor }: AvatarProps) {
  const initials = (name || 'U')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('') || 'U';

  const bgIndex = Math.abs(
    initials.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0)
  ) % PALETTE.length;

  const containerStyle = {
    width: size,
    height: size,
    borderRadius: size / 2,
    borderWidth: borderColor ? 2 : 0,
    borderColor,
    overflow: 'hidden' as const,
  };

  if (uri && (uri.startsWith('http') || uri.startsWith('file://') || uri.startsWith('data:'))) {
    return (
      <View style={containerStyle}>
        <Image
          source={{ uri }}
          style={{ width: size, height: size }}
          contentFit="cover"
          transition={180}
          cachePolicy="memory-disk"
        />
      </View>
    );
  }

  return (
    <View style={[containerStyle, styles.fallback, { backgroundColor: PALETTE[bgIndex] }]}>
      <Text style={[styles.initials, { fontSize: Math.max(11, Math.round(size * 0.36)) }]}>
        {initials}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  fallback: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  initials: {
    color: colors.white,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
});
