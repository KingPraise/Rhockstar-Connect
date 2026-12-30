import { useRef } from 'react';
import type { NativeScrollEvent, NativeSyntheticEvent } from 'react-native';
import { create } from 'zustand';

interface ChromeState {
  hidden: boolean;
  setHidden: (hidden: boolean) => void;
  show: () => void;
}

export const useChromeStore = create<ChromeState>((set) => ({
  hidden: false,
  setHidden: (hidden) => set((s) => (s.hidden === hidden ? s : { hidden })),
  show: () => set((s) => (s.hidden ? { hidden: false } : s)),
}));

export function useSmartScrollChrome() {
  const lastYRef = useRef(0);
  const setHidden = useChromeStore((s) => s.setHidden);

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const y = Math.max(0, e.nativeEvent.contentOffset.y);
    const delta = y - lastYRef.current;

    if (y < 36) {
      setHidden(false);
    } else if (delta > 14) {
      setHidden(true);
    } else if (delta < -10) {
      setHidden(false);
    }

    lastYRef.current = y;
  };

  return { onScroll, showChrome: () => setHidden(false) };
}
