import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme/colors';

export function VoiceNotePlayer({
  url,
  prompt,
  compact = false,
  isMine = false,
}: {
  url: string;
  prompt?: string;
  compact?: boolean;
  isMine?: boolean;
}) {
  const player = useAudioPlayer({ uri: url }, { updateInterval: 250 });
  const status = useAudioPlayerStatus(player);

  const playing = status?.playing || false;
  const duration = status?.duration || 0;
  const currentTime = status?.currentTime || 0;
  const progress = duration > 0 ? Math.min(1, currentTime / duration) : 0;

  const toggle = () => {
    if (playing) {
      player.pause();
    } else {
      if (duration > 0 && currentTime >= duration - 0.15) {
        void player.seekTo(0);
      }
      player.play();
    }
  };

  if (compact) {
    return (
      <View style={styles.compactRow}>
        <Pressable
          style={[
            styles.compactPlay,
            { backgroundColor: isMine ? 'rgba(255,255,255,0.22)' : colors.brand },
          ]}
          onPress={toggle}
        >
          <Ionicons name={playing ? 'pause' : 'play'} size={15} color={colors.white} />
        </Pressable>
        <View style={styles.compactTrack}>
          <View
            style={[
              styles.fill,
              {
                width: `${Math.round(progress * 100)}%`,
                backgroundColor: isMine ? colors.white : colors.cyan,
              },
            ]}
          />
        </View>
        <Text style={[styles.compactTime, isMine && { color: 'rgba(255,255,255,0.88)' }]}>
          {duration > 0 ? `${Math.round(currentTime)}s/${Math.round(duration)}s` : 'Audio'}
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.box}>
      {Boolean(prompt) && <Text style={styles.prompt}>{prompt}</Text>}
      <View style={styles.row}>
        <Pressable style={styles.playBtn} onPress={toggle}>
          <Ionicons name={playing ? 'pause' : 'play'} size={18} color={colors.white} />
        </Pressable>

        <View style={styles.track}>
          <View style={[styles.fill, { width: `${Math.round(progress * 100)}%` }]} />
        </View>

        <Text style={styles.time}>
          {duration > 0 ? `${Math.round(currentTime)}s / ${Math.round(duration)}s` : '15s'}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    backgroundColor: 'rgba(139,92,246,0.12)',
    borderRadius: 16,
    padding: 13,
    borderWidth: 1,
    borderColor: colors.borderBrand,
    gap: 10,
  },
  prompt: {
    color: colors.brandBright,
    fontSize: 12,
    fontWeight: '800',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  playBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.brand,
    alignItems: 'center',
    justifyContent: 'center',
  },
  track: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.14)',
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    backgroundColor: colors.cyan,
    borderRadius: 3,
  },
  time: {
    color: colors.textSecondary,
    fontSize: 11.5,
    fontWeight: '700',
    minWidth: 50,
    textAlign: 'right',
  },
  compactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minWidth: 185,
  },
  compactPlay: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  compactTrack: {
    flex: 1,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.2)',
    overflow: 'hidden',
  },
  compactTime: {
    color: colors.textSecondary,
    fontSize: 10.5,
    fontWeight: '700',
    minWidth: 36,
    textAlign: 'right',
  },
});
