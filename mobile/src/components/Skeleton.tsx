import { useEffect } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { colors } from '../theme/colors';

export function SkeletonBox({ style }: { style?: ViewStyle }) {
  const opacity = useSharedValue(0.35);

  useEffect(() => {
    opacity.value = withRepeat(
      withSequence(
        withTiming(0.85, { duration: 700 }),
        withTiming(0.35, { duration: 700 })
      ),
      -1,
      false
    );
  }, []);

  const anim = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return <Animated.View style={[styles.box, style, anim]} />;
}

export function PostSkeletonList() {
  return (
    <View style={{ paddingHorizontal: 14, gap: 12, paddingTop: 8 }}>
      {[1, 2, 3].map((k) => (
        <View key={k} style={styles.card}>
          <View style={styles.row}>
            <SkeletonBox style={{ width: 42, height: 42, borderRadius: 21 }} />
            <View style={{ flex: 1, gap: 7 }}>
              <SkeletonBox style={{ width: '48%', height: 13, borderRadius: 6 }} />
              <SkeletonBox style={{ width: '28%', height: 10, borderRadius: 5 }} />
            </View>
          </View>
          <View style={{ gap: 8 }}>
            <SkeletonBox style={{ width: '96%', height: 12, borderRadius: 6 }} />
            <SkeletonBox style={{ width: '78%', height: 12, borderRadius: 6 }} />
          </View>
          <SkeletonBox style={{ width: '100%', height: 185, borderRadius: 16 }} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    backgroundColor: '#1e293b',
  },
  card: {
    backgroundColor: colors.card,
    borderRadius: 20,
    padding: 16,
    gap: 14,
    borderWidth: 1,
    borderColor: colors.border,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
});
