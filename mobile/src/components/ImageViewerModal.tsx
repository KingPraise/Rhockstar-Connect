import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Dimensions,
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { saveMediaToGallery } from '../lib/download';
import { colors } from '../theme/colors';

const { width: SCREEN_W, height: SCREEN_H } = Dimensions.get('window');

function ZoomableImage({
  uri,
  onZoomChange,
}: {
  uri: string;
  onZoomChange: (zoomed: boolean) => void;
}) {
  const [isZoomed, setIsZoomed] = useState(false);
  const scale = useSharedValue(1);
  const savedScale = useSharedValue(1);
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);
  const savedTx = useSharedValue(0);
  const savedTy = useSharedValue(0);

  const syncZoom = (zoomed: boolean) => {
    setIsZoomed(zoomed);
    onZoomChange(zoomed);
  };

  const reset = () => {
    'worklet';
    scale.value = withSpring(1, { damping: 16, stiffness: 180 });
    savedScale.value = 1;
    tx.value = withSpring(0, { damping: 16, stiffness: 180 });
    ty.value = withSpring(0, { damping: 16, stiffness: 180 });
    savedTx.value = 0;
    savedTy.value = 0;
    runOnJS(syncZoom)(false);
  };

  const pinch = Gesture.Pinch()
    .onUpdate((e) => {
      const next = Math.min(4, Math.max(0.85, savedScale.value * e.scale));
      scale.value = next;
    })
    .onEnd(() => {
      if (scale.value <= 1.05) {
        reset();
      } else {
        savedScale.value = scale.value;
        runOnJS(syncZoom)(true);
      }
    });

  // Only enable single-finger Pan when zoomed in so FlatList handles normal horizontal swipes anywhere on the image
  const pan = Gesture.Pan()
    .enabled(isZoomed)
    .minPointers(1)
    .onUpdate((e) => {
      if (savedScale.value > 1.05) {
        const maxX = ((savedScale.value - 1) * SCREEN_W) / 2;
        const maxY = ((savedScale.value - 1) * SCREEN_H * 0.72) / 2;
        tx.value = Math.min(maxX, Math.max(-maxX, savedTx.value + e.translationX));
        ty.value = Math.min(maxY, Math.max(-maxY, savedTy.value + e.translationY));
      }
    })
    .onEnd(() => {
      savedTx.value = tx.value;
      savedTy.value = ty.value;
    });

  const doubleTap = Gesture.Tap()
    .numberOfTaps(2)
    .onEnd((e) => {
      if (savedScale.value > 1.1) {
        reset();
      } else {
        const target = 2.4;
        scale.value = withTiming(target, { duration: 220 });
        savedScale.value = target;
        const offsetX = (SCREEN_W / 2 - e.x) * (target - 1) * 0.6;
        const offsetY = (SCREEN_H * 0.39 - e.y) * (target - 1) * 0.6;
        tx.value = withTiming(offsetX, { duration: 220 });
        ty.value = withTiming(offsetY, { duration: 220 });
        savedTx.value = offsetX;
        savedTy.value = offsetY;
        runOnJS(syncZoom)(true);
      }
    });

  const composed = Gesture.Simultaneous(doubleTap, Gesture.Simultaneous(pinch, pan));

  const animStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: tx.value },
      { translateY: ty.value },
      { scale: scale.value },
    ],
  }));

  return (
    <View style={styles.page}>
      <GestureDetector gesture={composed}>
        <Animated.View style={[styles.zoomWrap, animStyle]}>
          <Image
            source={{ uri }}
            style={{ width: SCREEN_W, height: SCREEN_H * 0.78 }}
            contentFit="contain"
            cachePolicy="memory-disk"
          />
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

interface ImageViewerModalProps {
  visible: boolean;
  images: string[];
  initialIndex?: number;
  onClose: () => void;
}

export function ImageViewerModal({
  visible,
  images,
  initialIndex = 0,
  onClose,
}: ImageViewerModalProps) {
  const insets = useSafeAreaInsets();
  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  const [saving, setSaving] = useState(false);
  const [isAnyZoomed, setIsAnyZoomed] = useState(false);

  useEffect(() => {
    setCurrentIndex(initialIndex);
    setIsAnyZoomed(false);
  }, [initialIndex, visible]);

  const handleSave = async () => {
    const uri = images[currentIndex];
    if (!uri || saving) return;
    setSaving(true);
    await saveMediaToGallery(uri, 'image');
    setSaving(false);
  };

  if (!visible || images.length === 0) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <GestureHandlerRootView style={styles.root}>
        <View style={[styles.topBar, { paddingTop: insets.top + 10 }]}>
          <Text style={styles.counter}>
            {images.length > 1 ? `${currentIndex + 1} / ${images.length}` : 'Pinch or double-tap to zoom'}
          </Text>

          <View style={styles.controls}>
            <Pressable style={styles.ctrlBtn} onPress={() => void handleSave()} disabled={saving}>
              {saving ? (
                <ActivityIndicator size="small" color={colors.emerald} />
              ) : (
                <Ionicons name="download-outline" size={20} color={colors.emerald} />
              )}
            </Pressable>
            <Pressable style={styles.ctrlBtn} onPress={onClose}>
              <Ionicons name="close" size={22} color={colors.white} />
            </Pressable>
          </View>
        </View>

        <FlatList
          data={images}
          horizontal
          pagingEnabled
          scrollEnabled={!isAnyZoomed}
          showsHorizontalScrollIndicator={false}
          initialScrollIndex={Math.min(initialIndex, images.length - 1)}
          getItemLayout={(_, index) => ({
            length: SCREEN_W,
            offset: SCREEN_W * index,
            index,
          })}
          keyExtractor={(item, idx) => `${item}-${idx}`}
          onMomentumScrollEnd={(e) => {
            const idx = Math.round(e.nativeEvent.contentOffset.x / SCREEN_W);
            setCurrentIndex(idx);
            setIsAnyZoomed(false);
          }}
          renderItem={({ item }) => <ZoomableImage uri={item} onZoomChange={setIsAnyZoomed} />}
        />

        {images.length > 1 && (
          <View style={[styles.dots, { paddingBottom: insets.bottom + 20 }]}>
            {images.map((_, idx) => (
              <View
                key={idx}
                style={[styles.dot, idx === currentIndex && styles.dotActive]}
              />
            ))}
          </View>
        )}
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.98)',
  },
  topBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 20,
    paddingHorizontal: 16,
    paddingBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  counter: {
    color: colors.white,
    fontSize: 12.5,
    fontWeight: '700',
  },
  controls: {
    flexDirection: 'row',
    gap: 10,
  },
  ctrlBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(15,23,42,0.88)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  page: {
    width: SCREEN_W,
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  zoomWrap: {
    width: SCREEN_W,
    height: SCREEN_H * 0.78,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dots: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: 'rgba(255,255,255,0.35)',
  },
  dotActive: {
    width: 22,
    backgroundColor: colors.white,
  },
});
