import { useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { colors } from '../theme/colors';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const FULL_MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const DAYS_HDR = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

interface DatePickerModalProps {
  visible: boolean;
  value: Date;
  maxYear?: number;
  minYear?: number;
  title?: string;
  onSelect: (date: Date) => void;
  onClose: () => void;
}

export function DatePickerModal({
  visible,
  value,
  maxYear = new Date().getFullYear(),
  minYear = 1930,
  title = 'Select Date of Birth',
  onSelect,
  onClose,
}: DatePickerModalProps) {
  const insets = useSafeAreaInsets();
  const [year, setYear] = useState(value.getFullYear());
  const [month, setMonth] = useState(value.getMonth());
  const [day, setDay] = useState(value.getDate());
  const [mode, setMode] = useState<'day' | 'month' | 'year'>('day');

  const years = useMemo(() => {
    const arr: number[] = [];
    for (let y = maxYear; y >= minYear; y--) arr.push(y);
    return arr;
  }, [maxYear, minYear]);

  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstWeekday = new Date(year, month, 1).getDay();
  const cells = useMemo(() => {
    const arr: Array<number | null> = [];
    for (let i = 0; i < firstWeekday; i++) arr.push(null);
    for (let d = 1; d <= daysInMonth; d++) arr.push(d);
    return arr;
  }, [firstWeekday, daysInMonth]);

  const handleConfirm = () => {
    const safeDay = Math.min(day, new Date(year, month + 1, 0).getDate());
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    onSelect(new Date(year, month, safeDay));
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 18) }]}>
          <View style={styles.header}>
            <Text style={styles.title}>{title}</Text>
            <Pressable onPress={onClose} hitSlop={10}>
              <Ionicons name="close" size={22} color={colors.white} />
            </Pressable>
          </View>

          {/* Quick Tap Selectors for Month / Year / Day */}
          <View style={styles.switcherRow}>
            <Pressable
              style={[styles.switchPill, mode === 'month' && styles.switchActive]}
              onPress={() => setMode(mode === 'month' ? 'day' : 'month')}
            >
              <Text style={[styles.switchText, mode === 'month' && { color: colors.white }]}>
                {FULL_MONTHS[month]}
              </Text>
              <Ionicons name="chevron-down" size={14} color={mode === 'month' ? colors.white : colors.brandBright} />
            </Pressable>

            <Pressable
              style={[styles.switchPill, mode === 'year' && styles.switchActive]}
              onPress={() => setMode(mode === 'year' ? 'day' : 'year')}
            >
              <Text style={[styles.switchText, mode === 'year' && { color: colors.white }]}>
                {year}
              </Text>
              <Ionicons name="chevron-down" size={14} color={mode === 'year' ? colors.white : colors.brandBright} />
            </Pressable>

            <Pressable
              style={[styles.switchPill, mode === 'day' && styles.switchActive]}
              onPress={() => setMode('day')}
            >
              <Text style={[styles.switchText, mode === 'day' && { color: colors.white }]}>
                Day {Math.min(day, daysInMonth)}
              </Text>
            </Pressable>
          </View>

          {mode === 'month' && (
            <View style={styles.grid}>
              {MONTHS.map((m, idx) => {
                const active = idx === month;
                return (
                  <Pressable
                    key={m}
                    style={[styles.monthCell, active && styles.cellActive]}
                    onPress={() => {
                      void Haptics.selectionAsync();
                      setMonth(idx);
                      setMode('day');
                    }}
                  >
                    <Text style={[styles.cellText, active && { color: colors.white, fontWeight: '900' }]}>
                      {m}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          )}

          {mode === 'year' && (
            <ScrollView style={{ maxHeight: 260 }} contentContainerStyle={styles.grid}>
              {years.map((y) => {
                const active = y === year;
                return (
                  <Pressable
                    key={y}
                    style={[styles.yearCell, active && styles.cellActive]}
                    onPress={() => {
                      void Haptics.selectionAsync();
                      setYear(y);
                      setMode('month');
                    }}
                  >
                    <Text style={[styles.cellText, active && { color: colors.white, fontWeight: '900' }]}>
                      {y}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          )}

          {mode === 'day' && (
            <View style={styles.calBox}>
              <View style={styles.calNav}>
                <Pressable
                  style={styles.navBtn}
                  onPress={() => {
                    if (month === 0) {
                      setMonth(11);
                      setYear((y) => Math.max(minYear, y - 1));
                    } else {
                      setMonth((m) => m - 1);
                    }
                  }}
                >
                  <Ionicons name="chevron-back" size={18} color={colors.white} />
                </Pressable>
                <Text style={styles.calLabel}>
                  {FULL_MONTHS[month]} {year}
                </Text>
                <Pressable
                  style={styles.navBtn}
                  onPress={() => {
                    if (month === 11) {
                      setMonth(0);
                      setYear((y) => Math.min(maxYear, y + 1));
                    } else {
                      setMonth((m) => m + 1);
                    }
                  }}
                >
                  <Ionicons name="chevron-forward" size={18} color={colors.white} />
                </Pressable>
              </View>

              <View style={styles.daysHdr}>
                {DAYS_HDR.map((d, i) => (
                  <Text key={i} style={styles.dayHdrTxt}>{d}</Text>
                ))}
              </View>

              <View style={styles.daysGrid}>
                {cells.map((d, i) => {
                  if (d === null) {
                    return <View key={`empty-${i}`} style={styles.dayCell} />;
                  }
                  const active = d === Math.min(day, daysInMonth);
                  return (
                    <Pressable
                      key={`d-${d}`}
                      style={[styles.dayCell, active && styles.dayActive]}
                      onPress={() => {
                        void Haptics.selectionAsync();
                        setDay(d);
                      }}
                    >
                      <Text style={[styles.dayTxt, active && { color: colors.white, fontWeight: '900' }]}>
                        {d}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          )}

          <Pressable style={styles.confirmBtn} onPress={handleConfirm}>
            <Text style={styles.confirmTxt}>
              Confirm {MONTHS[month]} {Math.min(day, daysInMonth)}, {year}
            </Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(2,6,23,0.78)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 18,
    gap: 12,
    borderTopWidth: 1,
    borderTopColor: colors.borderStrong,
  },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { color: colors.white, fontSize: 17, fontWeight: '800' },
  switcherRow: { flexDirection: 'row', gap: 8 },
  switchPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: colors.input,
    borderWidth: 1,
    borderColor: colors.border,
  },
  switchActive: { backgroundColor: colors.brand, borderColor: colors.brandBright },
  switchText: { color: colors.textSecondary, fontSize: 13, fontWeight: '800' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingVertical: 6 },
  monthCell: {
    width: '31%',
    paddingVertical: 13,
    borderRadius: 12,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
  },
  yearCell: {
    width: '22.8%',
    paddingVertical: 11,
    borderRadius: 11,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
  },
  cellActive: { backgroundColor: colors.brand, borderColor: colors.brandBright },
  cellText: { color: colors.textSecondary, fontSize: 13.5, fontWeight: '700' },
  calBox: { gap: 8 },
  calNav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 4 },
  navBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  calLabel: { color: colors.white, fontSize: 15, fontWeight: '800' },
  daysHdr: { flexDirection: 'row' },
  dayHdrTxt: { width: '14.28%', textAlign: 'center', color: colors.textDim, fontSize: 12, fontWeight: '800' },
  daysGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  dayCell: {
    width: '14.28%',
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 999,
  },
  dayActive: { backgroundColor: colors.brand },
  dayTxt: { color: colors.textSecondary, fontSize: 14, fontWeight: '600' },
  confirmBtn: {
    backgroundColor: colors.brand,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 4,
  },
  confirmTxt: { color: colors.white, fontSize: 15, fontWeight: '800' },
});
