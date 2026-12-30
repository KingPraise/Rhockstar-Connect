import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import * as ImageManipulator from 'expo-image-manipulator';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { colors } from '../theme/colors';

interface PhotoEditorModalProps {
  visible: boolean;
  uri: string | null;
  onSave: (editedUri: string) => void;
  onClose: () => void;
}

export function PhotoEditorModal({ visible, uri, onSave, onClose }: PhotoEditorModalProps) {
  const insets = useSafeAreaInsets();
  const [workingUri, setWorkingUri] = useState<string | null>(uri);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setWorkingUri(uri);
  }, [uri, visible]);

  if (!visible || !workingUri) return null;

  const apply = async (actions: ImageManipulator.Action[]) => {
    if (busy || !workingUri) return;
    setBusy(true);
    try {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      const res = await ImageManipulator.manipulateAsync(workingUri, actions, {
        compress: 0.85,
        format: ImageManipulator.SaveFormat.JPEG,
      });
      setWorkingUri(res.uri);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={[styles.root, { paddingTop: insets.top, paddingBottom: insets.bottom + 14 }]}>
        <View style={styles.header}>
          <Pressable onPress={onClose} style={{ padding: 6 }}>
            <Ionicons name="close" size={22} color={colors.white} />
          </Pressable>
          <Text style={styles.title}>Edit Photo</Text>
          <Pressable
            style={styles.doneBtn}
            disabled={busy}
            onPress={() => {
              if (workingUri) onSave(workingUri);
              onClose();
            }}
          >
            <Text style={styles.doneTxt}>Done</Text>
          </Pressable>
        </View>

        <View style={styles.previewWrap}>
          <Image source={{ uri: workingUri }} style={styles.preview} contentFit="contain" />
          {busy && (
            <View style={styles.busyOverlay}>
              <ActivityIndicator size="large" color={colors.brandBright} />
            </View>
          )}
        </View>

        <View style={styles.tools}>
          <Pressable style={styles.toolBtn} onPress={() => void apply([{ rotate: 90 }])}>
            <Ionicons name="refresh-outline" size={22} color={colors.white} />
            <Text style={styles.toolLbl}>Rotate 90°</Text>
          </Pressable>
          <Pressable
            style={styles.toolBtn}
            onPress={() => void apply([{ flip: ImageManipulator.FlipType.Horizontal }])}
          >
            <Ionicons name="swap-horizontal-outline" size={22} color={colors.white} />
            <Text style={styles.toolLbl}>Flip H</Text>
          </Pressable>
          <Pressable
            style={styles.toolBtn}
            onPress={() => void apply([{ flip: ImageManipulator.FlipType.Vertical }])}
          >
            <Ionicons name="swap-vertical-outline" size={22} color={colors.white} />
            <Text style={styles.toolLbl}>Flip V</Text>
          </Pressable>
          <Pressable
            style={styles.toolBtn}
            onPress={() => {
              void Haptics.selectionAsync();
              setWorkingUri(uri);
            }}
          >
            <Ionicons name="arrow-undo-outline" size={22} color={colors.amber} />
            <Text style={[styles.toolLbl, { color: colors.amber }]}>Reset</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#020617' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  title: { color: colors.white, fontSize: 16.5, fontWeight: '800' },
  doneBtn: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 10, backgroundColor: colors.brand },
  doneTxt: { color: colors.white, fontSize: 13, fontWeight: '800' },
  previewWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 16 },
  preview: { width: '100%', height: '100%' },
  busyOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(2,6,23,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tools: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: 14,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
  },
  toolBtn: { alignItems: 'center', gap: 5, paddingHorizontal: 12 },
  toolLbl: { color: colors.textSecondary, fontSize: 11.5, fontWeight: '700' },
});
