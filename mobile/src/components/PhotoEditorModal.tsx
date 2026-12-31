import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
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
  onSave: (editedUri: string, captionOverlay?: string) => void;
  onClose: () => void;
}

type ToolTab = 'transform' | 'crop' | 'filters' | 'text' | 'resize';

const FILTER_PRESETS = [
  { id: 'none', label: 'Original', tint: 'transparent' },
  { id: 'warm', label: 'Golden', tint: 'rgba(245,158,11,0.16)' },
  { id: 'cool', label: 'Arctic', tint: 'rgba(56,189,248,0.16)' },
  { id: 'vivid', label: 'Rhockstar', tint: 'rgba(168,85,247,0.18)' },
  { id: 'rose', label: 'Velvet', tint: 'rgba(244,63,94,0.16)' },
  { id: 'noir', label: 'Moody', tint: 'rgba(2,6,23,0.34)' },
];

const CROP_RATIOS: Array<{ label: string; ratio: [number, number] | null }> = [
  { label: 'Original', ratio: null },
  { label: '1:1', ratio: [1, 1] },
  { label: '4:5', ratio: [4, 5] },
  { label: '16:9', ratio: [16, 9] },
  { label: '9:16', ratio: [9, 16] },
];

export function PhotoEditorModal({ visible, uri, onSave, onClose }: PhotoEditorModalProps) {
  const insets = useSafeAreaInsets();
  const [history, setHistory] = useState<string[]>([]);
  const [histIdx, setHistIdx] = useState(0);
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<ToolTab>('transform');
  const [filterId, setFilterId] = useState('none');
  const [caption, setCaption] = useState('');
  const [imgDims, setImgDims] = useState<{ width: number; height: number } | null>(null);

  useEffect(() => {
    if (uri && visible) {
      setHistory([uri]);
      setHistIdx(0);
      setFilterId('none');
      setCaption('');
      setTab('transform');
      void ImageManipulator.manipulateAsync(uri, [], { compress: 1 })
        .then((res) => setImgDims({ width: res.width, height: res.height }))
        .catch(() => setImgDims(null));
    }
  }, [uri, visible]);

  const workingUri = history[histIdx] || uri;
  if (!visible || !workingUri) return null;

  const pushUri = (nextUri: string, nextDims?: { width: number; height: number }) => {
    setHistory((prev) => {
      const sliced = prev.slice(0, histIdx + 1);
      return [...sliced, nextUri].slice(-20); // 20-step undo/redo stack
    });
    setHistIdx((prev) => Math.min(19, prev + 1));
    if (nextDims) setImgDims(nextDims);
  };

  const apply = async (actions: ImageManipulator.Action[], compress = 0.86) => {
    if (busy || !workingUri) return;
    setBusy(true);
    try {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      const res = await ImageManipulator.manipulateAsync(workingUri, actions, {
        compress,
        format: ImageManipulator.SaveFormat.JPEG,
      });
      pushUri(res.uri, { width: res.width, height: res.height });
    } finally {
      setBusy(false);
    }
  };

  const applyAspectCrop = async (ratio: [number, number] | null) => {
    if (!ratio) {
      if (uri) {
        setHistory([uri]);
        setHistIdx(0);
      }
      return;
    }
    setBusy(true);
    try {
      const probe = imgDims || (await ImageManipulator.manipulateAsync(workingUri, [], { compress: 1 }));
      const [rw, rh] = ratio;
      const targetAspect = rw / rh;
      const currentAspect = probe.width / probe.height;
      let cropW = probe.width;
      let cropH = probe.height;
      if (currentAspect > targetAspect) {
        cropW = Math.round(probe.height * targetAspect);
      } else {
        cropH = Math.round(probe.width / targetAspect);
      }
      const originX = Math.max(0, Math.floor((probe.width - cropW) / 2));
      const originY = Math.max(0, Math.floor((probe.height - cropH) / 2));
      const res = await ImageManipulator.manipulateAsync(
        workingUri,
        [{ crop: { originX, originY, width: cropW, height: cropH } }],
        { compress: 0.88, format: ImageManipulator.SaveFormat.JPEG }
      );
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      pushUri(res.uri, { width: res.width, height: res.height });
    } finally {
      setBusy(false);
    }
  };

  const canUndo = histIdx > 0;
  const canRedo = histIdx < history.length - 1;
  const activeFilter = FILTER_PRESETS.find((f) => f.id === filterId) || FILTER_PRESETS[0];

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={[styles.root, { paddingTop: insets.top, paddingBottom: insets.bottom + 10 }]}>
        <View style={styles.header}>
          <Pressable onPress={onClose} style={{ padding: 6 }}>
            <Ionicons name="close" size={22} color={colors.white} />
          </Pressable>

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Pressable
              disabled={!canUndo || busy}
              onPress={() => setHistIdx((i) => Math.max(0, i - 1))}
              style={[styles.histBtn, !canUndo && { opacity: 0.35 }]}
            >
              <Ionicons name="arrow-undo" size={17} color={colors.white} />
            </Pressable>
            <Pressable
              disabled={!canRedo || busy}
              onPress={() => setHistIdx((i) => Math.min(history.length - 1, i + 1))}
              style={[styles.histBtn, !canRedo && { opacity: 0.35 }]}
            >
              <Ionicons name="arrow-redo" size={17} color={colors.white} />
            </Pressable>
          </View>

          <Pressable
            style={styles.doneBtn}
            disabled={busy}
            onPress={() => {
              onSave(workingUri, caption.trim() || undefined);
              onClose();
            }}
          >
            <Text style={styles.doneTxt}>Apply</Text>
          </Pressable>
        </View>

        <View style={styles.previewWrap}>
          <View style={{ width: '100%', height: '100%', position: 'relative' }}>
            <Image source={{ uri: workingUri }} style={styles.preview} contentFit="contain" />
            {activeFilter.id !== 'none' && (
              <View
                pointerEvents="none"
                style={[styles.tintLayer, { backgroundColor: activeFilter.tint }]}
              />
            )}
            {Boolean(caption.trim()) && (
              <View pointerEvents="none" style={styles.captionOverlay}>
                <Text style={styles.captionTxt}>{caption.trim()}</Text>
              </View>
            )}
          </View>
          {imgDims && (
            <View style={styles.dimPill}>
              <Text style={styles.dimTxt}>
                {imgDims.width} × {imgDims.height}px • Step {histIdx + 1}/{history.length}
              </Text>
            </View>
          )}
          {busy && (
            <View style={styles.busyOverlay}>
              <ActivityIndicator size="large" color={colors.brandBright} />
            </View>
          )}
        </View>

        {/* Sub-tool control panel */}
        <View style={styles.subPanel}>
          {tab === 'transform' && (
            <View style={styles.rowAround}>
              <Pressable style={styles.toolBtn} onPress={() => void apply([{ rotate: 90 }])}>
                <Ionicons name="refresh-outline" size={21} color={colors.white} />
                <Text style={styles.toolLbl}>Rotate 90°</Text>
              </Pressable>
              <Pressable
                style={styles.toolBtn}
                onPress={() => void apply([{ flip: ImageManipulator.FlipType.Horizontal }])}
              >
                <Ionicons name="swap-horizontal-outline" size={21} color={colors.white} />
                <Text style={styles.toolLbl}>Flip H</Text>
              </Pressable>
              <Pressable
                style={styles.toolBtn}
                onPress={() => void apply([{ flip: ImageManipulator.FlipType.Vertical }])}
              >
                <Ionicons name="swap-vertical-outline" size={21} color={colors.white} />
                <Text style={styles.toolLbl}>Flip V</Text>
              </Pressable>
              <Pressable
                style={styles.toolBtn}
                onPress={() => {
                  if (uri) {
                    setHistory([uri]);
                    setHistIdx(0);
                    setFilterId('none');
                    setCaption('');
                  }
                }}
              >
                <Ionicons name="reload-outline" size={21} color={colors.amber} />
                <Text style={[styles.toolLbl, { color: colors.amber }]}>Reset</Text>
              </Pressable>
            </View>
          )}

          {tab === 'crop' && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
              {CROP_RATIOS.map((c) => (
                <Pressable
                  key={c.label}
                  style={styles.presetChip}
                  onPress={() => void applyAspectCrop(c.ratio)}
                >
                  <Ionicons name="crop-outline" size={16} color={colors.brandBright} />
                  <Text style={styles.presetTxt}>{c.label}</Text>
                </Pressable>
              ))}
            </ScrollView>
          )}

          {tab === 'filters' && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
              {FILTER_PRESETS.map((f) => {
                const active = filterId === f.id;
                return (
                  <Pressable
                    key={f.id}
                    style={[styles.presetChip, active && { borderColor: colors.brandBright, backgroundColor: colors.brandSoft }]}
                    onPress={() => setFilterId(f.id)}
                  >
                    <View style={[styles.swatchDot, { backgroundColor: f.id === 'none' ? '#94a3b8' : f.tint.replace(/0\.\d+\)/, '0.9)') }]} />
                    <Text style={[styles.presetTxt, active && { color: colors.white }]}>{f.label}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          )}

          {tab === 'text' && (
            <View style={{ paddingHorizontal: 14 }}>
              <TextInput
                style={styles.captionInput}
                placeholder="Add caption text overlay..."
                placeholderTextColor={colors.textDim}
                value={caption}
                onChangeText={setCaption}
                maxLength={100}
              />
            </View>
          )}

          {tab === 'resize' && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
              <Pressable style={styles.presetChip} onPress={() => void apply([{ resize: { width: 1440 } }], 0.9)}>
                <Text style={styles.presetTxt}>1440px Crisp</Text>
              </Pressable>
              <Pressable style={styles.presetChip} onPress={() => void apply([{ resize: { width: 1080 } }], 0.85)}>
                <Text style={styles.presetTxt}>1080px HD</Text>
              </Pressable>
              <Pressable style={styles.presetChip} onPress={() => void apply([{ resize: { width: 720 } }], 0.78)}>
                <Text style={styles.presetTxt}>720px Data Saver</Text>
              </Pressable>
            </ScrollView>
          )}
        </View>

        {/* Bottom tool category tabs */}
        <View style={styles.tabs}>
          {(
            [
              { id: 'transform', label: 'Rotate', icon: 'sync-outline' },
              { id: 'crop', label: 'Crop', icon: 'crop-outline' },
              { id: 'filters', label: 'Filters', icon: 'color-filter-outline' },
              { id: 'text', label: 'Text', icon: 'text-outline' },
              { id: 'resize', label: 'Resize', icon: 'resize-outline' },
            ] as const
          ).map((t) => {
            const active = tab === t.id;
            return (
              <Pressable key={t.id} style={styles.tabBtn} onPress={() => setTab(t.id)}>
                <Ionicons
                  name={t.icon}
                  size={20}
                  color={active ? colors.brandBright : colors.textMuted}
                />
                <Text style={[styles.tabLbl, active && { color: colors.brandBright }]}>
                  {t.label}
                </Text>
              </Pressable>
            );
          })}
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
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  histBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  doneBtn: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: colors.brand,
  },
  doneTxt: { color: colors.white, fontSize: 13.5, fontWeight: '800' },
  previewWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 14 },
  preview: { width: '100%', height: '100%' },
  tintLayer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  captionOverlay: {
    position: 'absolute',
    bottom: 28,
    left: 20,
    right: 20,
    alignItems: 'center',
  },
  captionTxt: {
    backgroundColor: 'rgba(2,6,23,0.78)',
    color: colors.white,
    fontSize: 15,
    fontWeight: '800',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 10,
    textAlign: 'center',
  },
  dimPill: {
    position: 'absolute',
    bottom: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(15,23,42,0.86)',
    borderWidth: 1,
    borderColor: colors.border,
  },
  dimTxt: { color: colors.textMuted, fontSize: 11, fontWeight: '700' },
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
  subPanel: {
    minHeight: 58,
    justifyContent: 'center',
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.card,
    paddingVertical: 8,
  },
  rowAround: { flexDirection: 'row', justifyContent: 'space-around' },
  chipRow: { gap: 8, paddingHorizontal: 14, alignItems: 'center' },
  presetChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  presetTxt: { color: colors.textSecondary, fontSize: 12.5, fontWeight: '700' },
  swatchDot: { width: 12, height: 12, borderRadius: 6 },
  captionInput: {
    backgroundColor: colors.input,
    borderRadius: 11,
    paddingHorizontal: 14,
    paddingVertical: 9,
    color: colors.white,
    fontSize: 13.5,
    borderWidth: 1,
    borderColor: colors.border,
  },
  toolBtn: { alignItems: 'center', gap: 4, paddingHorizontal: 12 },
  toolLbl: { color: colors.textSecondary, fontSize: 11.5, fontWeight: '700' },
  tabs: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingTop: 10,
    paddingBottom: 4,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  tabBtn: { alignItems: 'center', gap: 3, paddingHorizontal: 10 },
  tabLbl: { color: colors.textMuted, fontSize: 11, fontWeight: '700' },
});
