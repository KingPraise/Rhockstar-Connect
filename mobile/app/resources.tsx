import { useEffect, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { colors } from '../src/theme/colors';

const CAREER_PILLARS = [
  {
    pillar: '1. Profile & Personal Branding',
    items: [
      {
        title: 'Craft a Standout Value Headline',
        body: 'Combine your role, specialty, and measurable impact — e.g. "Full-Stack Engineer building high-scale payment APIs".',
      },
      {
        title: 'Maximize Your Job Match Score',
        body: 'List exact technical and domain skills in Edit Profile → Pro Mode so Rhockstar ranks you higher on matching roles.',
      },
      {
        title: 'Attach an ATS-Ready PDF Resume',
        body: 'Keep your uploaded CV crisp (1–2 pages) with quantified metrics and portfolio links.',
      },
    ],
  },
  {
    pillar: '2. Applications & Interview Mastery',
    items: [
      {
        title: 'Ace Remote & Hybrid Interviews',
        body: 'Structure behavioural answers around STAR (Situation, Task, Action, Result) with concrete numbers.',
      },
      {
        title: 'Ask High-Signal Employer Questions',
        body: 'Ask about 90-day success KPIs, engineering/product workflows, and team growth priorities.',
      },
      {
        title: 'Follow Up Through Professional Networking',
        body: 'Engage thoughtfully in Career & Tech Communities to get noticed directly by hiring founders.',
      },
    ],
  },
  {
    pillar: '3. Salary Negotiation & Career Growth',
    items: [
      {
        title: 'Benchmark Compensation Transparently',
        body: 'Research local and remote pay bands before quoting a single number; frame ranges around total value delivered.',
      },
      {
        title: 'Build Proof-of-Work in Public',
        body: 'Publish case studies, short demo videos, and project breakdowns on the Rhockstar Feed weekly.',
      },
      {
        title: 'Spot & Report Recruitment Scams',
        body: 'Legitimate employers never ask candidates to pay interview, training, or equipment fees. Report suspicious roles immediately.',
      },
    ],
  },
];

const DATING_PILLARS = [
  {
    pillar: '1. Building an Authentic 18+ Profile',
    items: [
      {
        title: 'Record a 15-Second Voice Vibe Check',
        body: 'Profiles with a warm voice intro and clear city/state receive dramatically higher match engagement.',
      },
      {
        title: 'Use Specific Conversation Prompts',
        body: 'Answer all 3 Dating Prompts with vivid details that give admirers an easy, natural icebreaker.',
      },
      {
        title: 'Curate Clear, Recent Photos',
        body: 'Include a bright solo portrait, a full-length shot, and a photo doing something you genuinely enjoy.',
      },
    ],
  },
  {
    pillar: '2. First Messages & Anti-Ghosting',
    items: [
      {
        title: 'Beat the 48-Hour Match Timer',
        body: 'Send a thoughtful first message within 48 hours of matching so great connections never go cold.',
      },
      {
        title: 'Open With Curiosity, Not Just "Hey"',
        body: 'Reference a prompt answer, shared community circle, or voice intro detail with an open-ended question.',
      },
      {
        title: 'Move at a Comfortable Pace',
        body: 'Keep chats inside Rhockstar DMs or voice notes until mutual trust and comfort are established.',
      },
    ],
  },
  {
    pillar: '3. Offline Meeting & Financial Safety',
    items: [
      {
        title: 'Meet in Busy Public Venues First',
        body: 'Choose daytime or well-lit public cafes/restaurants, share your live location with a friend, and arrange independent transport.',
      },
      {
        title: 'Zero Financial Requests Rule',
        body: 'Never send money, crypto, gift cards, or verification codes to anyone you meet online — no matter the emergency story.',
      },
      {
        title: 'Instant Block, Report & Incognito Controls',
        body: 'Use Block & Report immediately on disrespectful behaviour, or enable Double-Blind Incognito Mode (Pro/Elite) for extra privacy.',
      },
    ],
  },
];

export default function ResourcesScreen() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ tab?: string }>();
  const [tab, setTab] = useState<'career' | 'dating'>(
    params.tab === 'dating' ? 'dating' : 'career'
  );

  useEffect(() => {
    if (params.tab === 'dating') setTab('dating');
    else if (params.tab === 'career') setTab('career');
  }, [params.tab]);

  const pillars = tab === 'career' ? CAREER_PILLARS : DATING_PILLARS;
  const accent = tab === 'career' ? colors.cyan : colors.rose;

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={{ padding: 4 }}>
          <Ionicons name="arrow-back" size={20} color={colors.white} />
        </Pressable>
        <Text style={styles.title}>Career & Dating Resource Hub</Text>
        <View style={{ width: 28 }} />
      </View>

      <View style={styles.segWrap}>
        <View style={styles.seg}>
          <Pressable
            style={[styles.segBtn, tab === 'career' && styles.segActiveCyan]}
            onPress={() => setTab('career')}
          >
            <Text style={[styles.segText, tab === 'career' && { color: colors.white }]}>
              Career Playbook (9)
            </Text>
          </Pressable>
          <Pressable
            style={[styles.segBtn, tab === 'dating' && styles.segActiveRose]}
            onPress={() => setTab('dating')}
          >
            <Text style={[styles.segText, tab === 'dating' && { color: colors.white }]}>
              Dating & Safety (9)
            </Text>
          </Pressable>
        </View>
      </View>

      <ScrollView contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 28 }]}>
        {/* Featured Masterclass Spotlight Card */}
        <LinearGradient
          colors={tab === 'career' ? ['#0c4a6e', '#0f172a'] : ['#881337', '#0f172a']}
          style={styles.masterCard}
        >
          <View style={styles.masterTag}>
            <Ionicons name="play-circle" size={14} color={accent} />
            <Text style={[styles.masterTagTxt, { color: accent }]}>FEATURED MASTERCLASS</Text>
          </View>
          <Text style={styles.masterTitle}>
            {tab === 'career'
              ? 'How Top African Talent Land High-Paying Remote & Hybrid Roles'
              : 'Modern 18+ Dating: Building Real Chemistry While Staying 100% Safe'}
          </Text>
          <Text style={styles.masterSub}>
            {tab === 'career'
              ? 'Complete 9-part playbook covering ATS profile optimization, STAR storytelling, and compensation strategy.'
              : 'Essential 9-part guide to voice Vibe Checks, meaningful openers, and safe real-world first dates.'}
          </Text>
          <Pressable
            style={[styles.masterBtn, { backgroundColor: accent }]}
            onPress={() =>
              router.push(tab === 'career' ? '/edit-profile' : '/dating-setup')
            }
          >
            <Text style={{ color: '#020617', fontSize: 13, fontWeight: '900' }}>
              {tab === 'career' ? 'Optimize My Career Profile →' : 'Upgrade My Dating Profile →'}
            </Text>
          </Pressable>
        </LinearGradient>

        {pillars.map((group) => (
          <View key={group.pillar} style={{ gap: 9 }}>
            <Text style={[styles.pillarTitle, { color: accent }]}>{group.pillar}</Text>
            {group.items.map((g) => (
              <View key={g.title} style={styles.card}>
                <Text style={styles.cardTitle}>{g.title}</Text>
                <Text style={styles.cardBody}>{g.body}</Text>
              </View>
            ))}
          </View>
        ))}

        <Pressable
          style={styles.webLink}
          onPress={() =>
            void Linking.openURL(
              tab === 'career'
                ? 'https://rhockstarconnect.com/resources/career'
                : 'https://rhockstarconnect.com/resources/dating'
            )
          }
        >
          <Ionicons name="globe-outline" size={18} color={colors.brandBright} />
          <Text style={styles.webLinkText}>Open Full Web Resource Hub</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  title: { color: colors.white, fontSize: 16.5, fontWeight: '800' },
  segWrap: { padding: 12, backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.border },
  seg: { flexDirection: 'row', backgroundColor: colors.input, borderRadius: 12, padding: 3, gap: 3 },
  segBtn: { flex: 1, paddingVertical: 8, borderRadius: 9, alignItems: 'center' },
  segActiveCyan: { backgroundColor: '#0284c7' },
  segActiveRose: { backgroundColor: colors.rose },
  segText: { color: colors.textMuted, fontSize: 12.5, fontWeight: '800' },
  scroll: { padding: 14, gap: 14 },
  masterCard: {
    borderRadius: 20,
    padding: 18,
    gap: 8,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  masterTag: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  masterTagTxt: { fontSize: 10.5, fontWeight: '900', letterSpacing: 0.8 },
  masterTitle: { color: colors.white, fontSize: 17.5, fontWeight: '900', lineHeight: 23 },
  masterSub: { color: colors.textSecondary, fontSize: 13, lineHeight: 19 },
  masterBtn: {
    alignSelf: 'flex-start',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 11,
    marginTop: 4,
  },
  pillarTitle: { fontSize: 13, fontWeight: '900', textTransform: 'uppercase', letterSpacing: 0.5, marginTop: 4 },
  card: {
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: 15,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 5,
  },
  cardTitle: { color: colors.white, fontSize: 14.5, fontWeight: '800' },
  cardBody: { color: colors.textSecondary, fontSize: 13, lineHeight: 19 },
  webLink: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    borderRadius: 14,
    backgroundColor: colors.brandSoft,
    borderWidth: 1,
    borderColor: colors.borderBrand,
  },
  webLinkText: { color: colors.white, fontSize: 13.5, fontWeight: '700' },
});
