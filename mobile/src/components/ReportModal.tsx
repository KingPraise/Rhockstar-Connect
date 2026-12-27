import { useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { submitSafetyReport } from '../lib/services';
import { colors } from '../theme/colors';
import { GradientButton } from './GradientButton';

const REASONS = [
  { id: 'harassment', label: 'Harassment or Bullying' },
  { id: 'spam_scam', label: 'Spam or Scam' },
  { id: 'inappropriate_content', label: 'Inappropriate or Explicit Content' },
  { id: 'underage_or_fake', label: 'Underage or Fake Profile' },
  { id: 'copyright_ip', label: 'Copyright / IP Violation' },
  { id: 'other', label: 'Other Safety Concern' },
];

interface ReportModalProps {
  visible: boolean;
  onClose: () => void;
  targetId: string;
  targetType: 'post' | 'user' | 'message' | 'dating_profile';
  reporterId: string;
  targetLabel?: string;
}

export function ReportModal({
  visible,
  onClose,
  targetId,
  targetType,
  reporterId,
  targetLabel,
}: ReportModalProps) {
  const [reason, setReason] = useState('harassment');
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    setSubmitting(true);
    try {
      await submitSafetyReport({ targetId, targetType, reporterId, reason, details });
      setDetails('');
      onClose();
      Alert.alert('Report Received', 'Thank you. Our moderation team will review this promptly.');
    } catch {
      Alert.alert('Error', 'Could not submit report. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.sheet} onPress={(e) => e.stopPropagation()}>
          <View style={styles.handle} />
          <View style={styles.header}>
            <Text style={styles.title}>Report {targetLabel || targetType.replace('_', ' ')}</Text>
            <Pressable onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close" size={20} color={colors.textMuted} />
            </Pressable>
          </View>

          <ScrollView style={{ maxHeight: 360 }} showsVerticalScrollIndicator={false}>
            <View style={{ gap: 8, marginBottom: 14 }}>
              {REASONS.map((r) => {
                const active = reason === r.id;
                return (
                  <Pressable
                    key={r.id}
                    onPress={() => setReason(r.id)}
                    style={[styles.reasonRow, active && styles.reasonActive]}
                  >
                    <Ionicons
                      name={active ? 'radio-button-on' : 'radio-button-off'}
                      size={18}
                      color={active ? colors.rose : colors.textDim}
                    />
                    <Text style={[styles.reasonText, active && { color: colors.white }]}>
                      {r.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <TextInput
              style={styles.input}
              placeholder="Optional details for moderators..."
              placeholderTextColor={colors.textDim}
              value={details}
              onChangeText={setDetails}
              multiline
              numberOfLines={3}
            />
          </ScrollView>

          <GradientButton
            title="Submit Safety Report"
            onPress={handleSubmit}
            loading={submitting}
            colors={['#e11d48', '#be123c']}
            style={{ marginTop: 14 }}
          />
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.72)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    padding: 20,
    paddingBottom: 34,
    borderTopWidth: 1,
    borderColor: colors.borderStrong,
  },
  handle: {
    width: 42,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignSelf: 'center',
    marginBottom: 14,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  title: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.white,
    textTransform: 'capitalize',
  },
  closeBtn: {
    padding: 6,
    borderRadius: 99,
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  reasonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 13,
    borderRadius: 14,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  reasonActive: {
    borderColor: colors.rose,
    backgroundColor: colors.roseSoft,
  },
  reasonText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  input: {
    backgroundColor: colors.input,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 12,
    color: colors.white,
    fontSize: 14,
    minHeight: 80,
    textAlignVertical: 'top',
  },
});
