import { type ComponentRef, useRef, useState } from 'react';
import {
  Dimensions,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  FadeIn,
  FadeInDown,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { useAuthStore } from '../store/useAuthStore';
import { colors } from '../theme/colors';

const { width: SW, height: SH } = Dimensions.get('window');

type AIPersona = 'career' | 'dating' | 'business';

interface AIMsg {
  id: string;
  role: 'user' | 'ai';
  content: string;
}

const PERSONAS: { key: AIPersona; label: string; icon: keyof typeof Ionicons.glyphMap; color: string; hint: string }[] = [
  {
    key: 'career',
    label: 'Career Coach',
    icon: 'briefcase',
    color: '#38bdf8',
    hint: 'Ask about CVs, interviews, or job match tips...',
  },
  {
    key: 'dating',
    label: 'Wingman',
    icon: 'heart',
    color: '#f43f5e',
    hint: 'Ask for conversation starters or bio polish...',
  },
  {
    key: 'business',
    label: 'Business',
    icon: 'trending-up',
    color: '#a855f7',
    hint: 'Ask how to grow reach or hire faster...',
  },
];

// Mirrors src/lib/services/ai.ts + richer contextual prompts
function buildAIReply(persona: AIPersona, prompt: string): string {
  const lower = prompt.toLowerCase();
  if (persona === 'dating') {
    if (lower.includes('opener') || lower.includes('first message') || lower.includes('hi')) {
      return 'Skip "hey"! Reference a detail from their photos or voice vibe check, then ask a playful either/or question to spark an effortless reply.';
    }
    if (lower.includes('bio') || lower.includes('profile')) {
      return 'Lead with what makes your weekend exciting, add 1 specific interest, and record a 15s Voice Vibe Check — profiles with voice intros stand out dramatically.';
    }
    return 'Keep your bio genuine, highlight your passions, confirm your city/state for local matches, and start conversations with open-ended questions about shared interests!';
  }
  if (persona === 'business') {
    if (lower.includes('hire') || lower.includes('job') || lower.includes('recruit')) {
      return 'Post clear, skill-tagged roles via Employer Job Manager, highlight remote/hybrid flexibility and pay band, and mark filled vacancies promptly to build trust.';
    }
    return 'To elevate your business on Rhockstar Connect: showcase your core value in your profile headline, post regular insights on the Feed, and engage inside topic Communities to build credibility.';
  }
  if (lower.includes('cv') || lower.includes('resume') || lower.includes('headline')) {
    return 'Use a results-first headline ("Product Designer helping fintechs ship faster"), list measurable wins with numbers, and add your exact core skills so AI job matching ranks you higher.';
  }
  if (lower.includes('interview')) {
    return 'Frame every answer with STAR (Situation, Task, Action, Result) and prepare 2 sharp questions about team goals and success metrics in the first 90 days.';
  }
  return 'To optimize your career profile: tailor your headline with key technical skills, share insights on the Feed, and apply to job listings with high match scores!';
}

export function AIAssistantFab() {
  const insets = useSafeAreaInsets();
  const aiWidgetVisible = useAuthStore((s) => s.aiWidgetVisible);
  const [open, setOpen] = useState(false);
  const [persona, setPersona] = useState<AIPersona>('career');
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<AIMsg[]>([
    {
      id: 'welcome',
      role: 'ai',
      content: 'Hi! I am Rhockstar AI. Pick a mode above — Career Coach, Dating Wingman, or Business — and ask me anything.',
    },
  ]);
  const listRef = useRef<ComponentRef<typeof FlatList<AIMsg>>>(null);

  const offsetX = useSharedValue(0);
  const offsetY = useSharedValue(0);
  const savedX = useSharedValue(0);
  const savedY = useSharedValue(0);

  const openAssistant = () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setOpen(true);
  };

  const pan = Gesture.Pan()
    .onUpdate((e) => {
      offsetX.value = Math.min(10, Math.max(-(SW - 76), savedX.value + e.translationX));
      offsetY.value = Math.min(40, Math.max(-(SH - 240), savedY.value + e.translationY));
    })
    .onEnd(() => {
      // Snap cleanly to left or right screen edge
      const snapLeft = offsetX.value < -(SW / 2 - 44);
      const targetX = snapLeft ? -(SW - 76) : 0;
      offsetX.value = withSpring(targetX, { damping: 16, stiffness: 180 });
      savedX.value = targetX;
      savedY.value = offsetY.value;
    });

  const tap = Gesture.Tap().onEnd(() => {
    runOnJS(openAssistant)();
  });

  const dragOrTap = Gesture.Exclusive(pan, tap);

  const fabAnimStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: offsetX.value }, { translateY: offsetY.value }],
  }));

  if (!aiWidgetVisible) return null;

  const activePersona = PERSONAS.find((p) => p.key === persona)!;

  const handleSend = () => {
    const clean = input.trim();
    if (!clean) return;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const userMsg: AIMsg = { id: `u_${Date.now()}`, role: 'user', content: clean };
    const aiMsg: AIMsg = {
      id: `a_${Date.now() + 1}`,
      role: 'ai',
      content: buildAIReply(persona, clean),
    };
    setMessages((prev) => [...prev, userMsg, aiMsg]);
    setInput('');
    setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 80);
  };

  return (
    <>
      <GestureDetector gesture={dragOrTap}>
        <Animated.View
          style={[
            styles.fab,
            { bottom: 72 + Math.max(insets.bottom, 6) },
            fabAnimStyle,
          ]}
        >
          <LinearGradient
            colors={['#a855f7', '#38bdf8']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.fabGrad}
          >
            <Ionicons name="planet" size={23} color={colors.white} />
          </LinearGradient>
        </Animated.View>
      </GestureDetector>

      <Modal visible={open} animationType="slide" transparent>
        <View style={styles.backdrop}>
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            style={styles.sheetWrap}
          >
            <Animated.View entering={FadeInDown.duration(220)} style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 14) }]}>
              <View style={styles.head}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <LinearGradient colors={['#a855f7', '#38bdf8']} style={styles.headIcon}>
                    <Ionicons name="planet" size={18} color={colors.white} />
                  </LinearGradient>
                  <View>
                    <Text style={styles.title}>Rhockstar AI</Text>
                    <Text style={styles.sub}>Smart {activePersona.label} Assistant</Text>
                  </View>
                </View>
                <Pressable onPress={() => setOpen(false)} style={styles.closeBtn}>
                  <Ionicons name="close" size={20} color={colors.white} />
                </Pressable>
              </View>

              <View style={styles.personaRow}>
                {PERSONAS.map((p) => {
                  const active = p.key === persona;
                  return (
                    <Pressable
                      key={p.key}
                      onPress={() => {
                        void Haptics.selectionAsync();
                        setPersona(p.key);
                      }}
                      style={[
                        styles.personaChip,
                        active && { backgroundColor: `${p.color}28`, borderColor: p.color },
                      ]}
                    >
                      <Ionicons name={p.icon} size={14} color={active ? p.color : colors.textMuted} />
                      <Text style={[styles.personaText, active && { color: colors.white }]}>
                        {p.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <FlatList
                ref={listRef}
                data={messages}
                keyExtractor={(m) => m.id}
                contentContainerStyle={styles.chatList}
                renderItem={({ item }) => (
                  <Animated.View
                    entering={FadeIn.duration(180)}
                    style={[
                      styles.bubble,
                      item.role === 'user' ? styles.userBubble : styles.aiBubble,
                    ]}
                  >
                    <Text style={styles.bubbleText}>{item.content}</Text>
                  </Animated.View>
                )}
              />

              <View style={styles.inputBar}>
                <TextInput
                  style={styles.input}
                  placeholder={activePersona.hint}
                  placeholderTextColor={colors.textDim}
                  value={input}
                  onChangeText={setInput}
                  onSubmitEditing={handleSend}
                  returnKeyType="send"
                />
                <Pressable
                  style={[styles.sendBtn, !input.trim() && { opacity: 0.45 }]}
                  onPress={handleSend}
                  disabled={!input.trim()}
                >
                  <Ionicons name="send" size={17} color={colors.white} />
                </Pressable>
              </View>
            </Animated.View>
          </KeyboardAvoidingView>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  fab: {
    position: 'absolute',
    right: 14,
    zIndex: 40,
    shadowColor: '#a855f7',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.5,
    shadowRadius: 12,
    elevation: 10,
  },
  fabGrad: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.28)',
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(2,6,23,0.72)',
    justifyContent: 'flex-end',
  },
  sheetWrap: { maxHeight: '78%' },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    borderTopColor: colors.borderStrong,
    overflow: 'hidden',
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  headIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { color: colors.white, fontSize: 16, fontWeight: '900' },
  sub: { color: colors.textMuted, fontSize: 11.5 },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  personaRow: {
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  personaChip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: colors.input,
    borderWidth: 1,
    borderColor: colors.border,
  },
  personaText: { color: colors.textMuted, fontSize: 11, fontWeight: '800' },
  chatList: { padding: 14, gap: 9, minHeight: 220, maxHeight: 340 },
  bubble: { maxWidth: '84%', borderRadius: 16, padding: 11 },
  userBubble: { alignSelf: 'flex-end', backgroundColor: colors.brand, borderBottomRightRadius: 4 },
  aiBubble: {
    alignSelf: 'flex-start',
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderBottomLeftRadius: 4,
  },
  bubbleText: { color: colors.white, fontSize: 13.5, lineHeight: 19 },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  input: {
    flex: 1,
    backgroundColor: colors.input,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 10,
    color: colors.white,
    fontSize: 13.5,
    borderWidth: 1,
    borderColor: colors.border,
  },
  sendBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.brand,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
