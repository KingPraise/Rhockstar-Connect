import { NextResponse } from 'next/server';
import { adminAuth, adminDb, getAdminAuth, getAdminDb } from '@/lib/firebase-admin';
import { FieldValue } from 'firebase-admin/firestore';

const RESERVED_USERNAMES = new Set([
  'admin', 'administrator', 'support', 'help', 'team', 'official', 'verified', 'verify',
  'security', 'system', 'moderator', 'mod', 'staff', 'founder', 'ceo', 'owner', 'developer',
  'dev', 'news', 'updates', 'blog', 'careers', 'jobs', 'ads', 'advertise', 'business',
  'press', 'media', 'privacy', 'legal', 'terms', 'community', 'events', 'feedback',
  'report', 'appeal', 'notifications', 'api', 'bot', 'ai', 'assistant', 'store', 'market',
  'payments', 'wallet', 'rhockstarconnect', 'rhockstarnation',
  'rhockstar_support', 'rhockstar_help', 'rhockstar_official', 'connectsupport', 'connectadmin',
]);

async function pickUniqueUsername(db: FirebaseFirestore.Firestore, baseSeed: string): Promise<string> {
  const cleaned = baseSeed
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '')
    .replace(/^_+|_+$/g, '')
    .slice(0, 18);
  const root = cleaned.length >= 3 && !RESERVED_USERNAMES.has(cleaned) ? cleaned : 'rhockstar';

  const candidates = [
    root,
    `${root}_${Math.floor(100 + Math.random() * 899)}`,
    `${root}_${Math.floor(1000 + Math.random() * 8999)}`,
    `user_${Date.now().toString(36).slice(-6)}`,
  ];

  for (const candidate of candidates) {
    if (RESERVED_USERNAMES.has(candidate)) continue;
    const snap = await db.collection('users').where('username', '==', candidate).limit(1).get();
    if (snap.empty) return candidate;
  }

  return `user_${Date.now().toString(36)}`;
}

export async function POST(req: Request) {
  try {
    const authHeader = req.headers.get('authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const token = authHeader.slice(7).trim();
    const auth = getAdminAuth() || adminAuth;
    const db = getAdminDb() || adminDb;
    if (!auth || !db) {
      return NextResponse.json({ error: 'Auth service unavailable' }, { status: 503 });
    }

    const decoded = await auth.verifyIdToken(token);
    const uid = decoded.uid;
    const body = await req.json().catch(() => ({}));
    const accountType = body?.accountType === 'employer' ? 'employer' : 'standard';
    const referralCode = typeof body?.referralCode === 'string' ? body.referralCode.trim() : '';

    const userRef = db.collection('users').doc(uid);
    const existing = await userRef.get();
    if (existing.exists) {
      // Never overwrite an existing active user profile!
      await userRef.update({ lastLogin: FieldValue.serverTimestamp() }).catch(() => {});
      return NextResponse.json({ success: true, isNew: false, profile: existing.data() });
    }

    const email = (decoded.email || '').toLowerCase().trim();
    const fullName = (decoded.name || email.split('@')[0] || 'Rhockstar Member').trim();
    const avatar = decoded.picture || '';
    const seed = email.split('@')[0] || fullName.split(' ')[0] || 'member';
    const username = await pickUniqueUsername(db, seed);

    const newProfile = {
      uid,
      fullName,
      username,
      email,
      avatar,
      accountType,
      bio: '',
      headline: '',
      location: { city: '', state: '', country: '' },
      stats: { posts: 0, followers: 0, following: 0, connections: 0 },
      referralCode: username,
      referralCount: 0,
      referredFriends: [],
      claimedRewards: [],
      createdAt: FieldValue.serverTimestamp(),
      lastLogin: FieldValue.serverTimestamp(),
    };

    try {
      // Atomic create() guarantees we can never overwrite a concurrent write
      await userRef.create(newProfile);
    } catch (createErr: unknown) {
      const code = (createErr as { code?: number | string })?.code;
      if (code === 6 || String(code).includes('ALREADY_EXISTS')) {
        const retry = await userRef.get();
        return NextResponse.json({ success: true, isNew: false, profile: retry.data() });
      }
      throw createErr;
    }

    if (referralCode) {
      try {
        const cleanRefCode = referralCode.replace('@', '').toLowerCase();
        const refSnap = await db.collection('users').where('username', '==', cleanRefCode).limit(1).get();
        const referrerDoc = !refSnap.empty ? refSnap.docs[0] : null;
        if (referrerDoc && referrerDoc.id !== uid) {
          const referrerData = referrerDoc.data() || {};
          await Promise.all([
            userRef.update({ referredBy: referrerDoc.id, referredByCode: cleanRefCode }),
            referrerDoc.ref.update({
              referralCount: FieldValue.increment(1),
              referredFriends: FieldValue.arrayUnion({
                uid,
                name: fullName,
                joinedAt: new Date().toISOString(),
              }),
            }),
            db.collection('referrals').add({
              referrerId: referrerDoc.id,
              referrerName: referrerData.fullName || referrerData.username || 'Promoter',
              referrerUsername: referrerData.username || cleanRefCode,
              referredUserId: uid,
              referredName: fullName,
              codeUsed: cleanRefCode,
              createdAt: FieldValue.serverTimestamp(),
            }),
          ]);
        }
      } catch (refErr) {
        console.warn('Google onboard referral warning:', refErr);
      }
    }

    const saved = await userRef.get();
    return NextResponse.json({ success: true, isNew: true, profile: saved.data() });
  } catch (err: unknown) {
    console.error('Google onboard error:', err);
    return NextResponse.json(
      { error: (err as Error).message || 'Google onboarding failed' },
      { status: 500 }
    );
  }
}
