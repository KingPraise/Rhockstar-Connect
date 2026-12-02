import { NextResponse } from 'next/server';
import { adminDb, adminAuth } from '@/lib/firebase-admin';
import { FieldValue } from 'firebase-admin/firestore';

export async function POST(req: Request) {
  try {
    if (!adminAuth || !adminDb) {
      return NextResponse.json({ error: 'Firebase Admin not initialized' }, { status: 500 });
    }

    const authHeader = req.headers.get('authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'Unauthorized: Missing token' }, { status: 401 });
    }

    const token = authHeader.split('Bearer ')[1];
    let decodedToken;
    try {
      decodedToken = await adminAuth.verifyIdToken(token);
    } catch {
      return NextResponse.json({ error: 'Unauthorized: Invalid token' }, { status: 401 });
    }

    const callerDoc = await adminDb.collection('users').doc(decodedToken.uid).get();
    if (!callerDoc.exists || callerDoc.data()?.role !== 'admin') {
      return NextResponse.json({ error: 'Forbidden: Admin access required' }, { status: 403 });
    }

    const body = await req.json().catch(() => ({}));
    const { mode, targetUid } = body as { mode?: 'single' | 'all'; targetUid?: string };

    if (mode === 'single') {
      if (!targetUid || typeof targetUid !== 'string') {
        return NextResponse.json({ error: 'Missing targetUid' }, { status: 400 });
      }

      await adminDb.collection('users').doc(targetUid).update({
        referralCount: 0,
        referredFriends: [],
      });

      const logsSnap = await adminDb
        .collection('referrals')
        .where('referrerId', '==', targetUid)
        .get();

      for (let i = 0; i < logsSnap.docs.length; i += 400) {
        const batch = adminDb.batch();
        logsSnap.docs.slice(i, i + 400).forEach((d) => batch.delete(d.ref));
        await batch.commit();
      }

      await adminDb.collection('audit_logs').add({
        userId: targetUid,
        adminId: decodedToken.uid,
        type: 'admin_referral_reset_single',
        deletedLogs: logsSnap.size,
        createdAt: FieldValue.serverTimestamp(),
      });

      return NextResponse.json({
        success: true,
        message: 'User referral count and logs reset to 0.',
      });
    }

    if (mode === 'all') {
      const [usersSnap, logsSnap] = await Promise.all([
        adminDb.collection('users').get(),
        adminDb.collection('referrals').get(),
      ]);

      const usersToReset = usersSnap.docs.filter((d) => {
        const data = d.data();
        return (data.referralCount && data.referralCount > 0) ||
          (Array.isArray(data.referredFriends) && data.referredFriends.length > 0);
      });

      for (let i = 0; i < usersToReset.length; i += 400) {
        const batch = adminDb.batch();
        usersToReset.slice(i, i + 400).forEach((d) => {
          batch.update(d.ref, { referralCount: 0, referredFriends: [] });
        });
        await batch.commit();
      }

      for (let i = 0; i < logsSnap.docs.length; i += 400) {
        const batch = adminDb.batch();
        logsSnap.docs.slice(i, i + 400).forEach((d) => batch.delete(d.ref));
        await batch.commit();
      }

      await adminDb.collection('audit_logs').add({
        userId: decodedToken.uid,
        adminId: decodedToken.uid,
        type: 'admin_referral_reset_all',
        resetUsersCount: usersToReset.length,
        deletedLogs: logsSnap.size,
        createdAt: FieldValue.serverTimestamp(),
      });

      return NextResponse.json({
        success: true,
        message: `Reset referral counts for ${usersToReset.length} users and cleared ${logsSnap.size} referral logs.`,
      });
    }

    return NextResponse.json({ error: 'Invalid mode. Use "single" or "all".' }, { status: 400 });
  } catch (err: any) {
    console.error('Error resetting referral counts:', err);
    return NextResponse.json({ error: err?.message || 'Failed to reset referrals' }, { status: 500 });
  }
}
