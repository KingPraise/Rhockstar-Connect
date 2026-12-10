import { NextResponse } from 'next/server';
import { adminDb, adminAuth } from '@/lib/firebase-admin';

function toMillis(val: any): number | null {
  if (!val) return null;
  if (typeof val.toMillis === 'function') return val.toMillis();
  if (typeof val.seconds === 'number') return val.seconds * 1000;
  if (typeof val === 'string') {
    const parsed = Date.parse(val);
    return Number.isNaN(parsed) ? null : parsed;
  }
  return null;
}

export async function GET(req: Request) {
  try {
    if (!adminAuth || !adminDb) {
      return NextResponse.json({ error: 'Firebase Admin not initialized' }, { status: 500 });
    }

    const authHeader = req.headers.get('authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const token = authHeader.split('Bearer ')[1];
    let decodedToken;
    try {
      decodedToken = await adminAuth.verifyIdToken(token);
    } catch {
      return NextResponse.json({ error: 'Invalid token' }, { status: 401 });
    }

    const callerDoc = await adminDb.collection('users').doc(decodedToken.uid).get();
    if (!callerDoc.exists || callerDoc.data()?.role !== 'admin') {
      return NextResponse.json({ error: 'Forbidden: Admin access required' }, { status: 403 });
    }

    const now = Date.now();
    const dayMs = 24 * 60 * 60 * 1000;
    const cutoff1d = now - dayMs;
    const cutoff7d = now - 7 * dayMs;
    const cutoff30d = now - 30 * dayMs;

    const [
      usersSnap,
      postsSnap,
      communitiesCount,
      connectionsCount,
      matchesCount,
      jobsCount,
      applicationsCount,
      adsSnap,
    ] = await Promise.all([
      adminDb.collection('users').get(),
      adminDb.collection('posts').get(),
      adminDb.collection('communities').count().get(),
      adminDb.collection('connections').where('status', '==', 'accepted').count().get(),
      adminDb.collection('matches').count().get(),
      adminDb.collection('jobs').count().get(),
      adminDb.collection('job_applications').count().get(),
      adminDb.collection('advertisements').get(),
    ]);

    let newUsers7d = 0;
    let newUsers30d = 0;
    let referralSignups = 0;
    let dau = 0;
    let wau = 0;
    let mau = 0;
    let paidSubscribers = 0;
    let paidMRR = 0;

    for (const docSnap of usersSnap.docs) {
      const u = docSnap.data();
      const createdMs = toMillis(u.createdAt);
      if (createdMs) {
        if (createdMs >= cutoff7d) newUsers7d++;
        if (createdMs >= cutoff30d) newUsers30d++;
      }
      if (u.referredBy) referralSignups++;

      const lastSeenMs =
        toMillis(u.lastSeen) ||
        toMillis(u.lastActiveDate) ||
        toMillis(u.lastLogin) ||
        createdMs;

      if (lastSeenMs) {
        if (lastSeenMs >= cutoff1d) dau++;
        if (lastSeenMs >= cutoff7d) wau++;
        if (lastSeenMs >= cutoff30d) mau++;
      }

      const isPaid = u.subscriptionSource === 'paid' || u.acquisitionType === 'paid';
      if ((u.subscriptionTier === 'pro' || u.subscriptionTier === 'elite') && u.subscriptionStatus === 'active' && isPaid) {
        paidSubscribers++;
        paidMRR += u.subscriptionTier === 'elite' ? 5 : 2;
      }
    }

    let posts7d = 0;
    for (const pSnap of postsSnap.docs) {
      const pMs = toMillis(pSnap.data().createdAt);
      if (pMs && pMs >= cutoff7d) posts7d++;
    }

    const paidAds = adsSnap.docs.filter((d) => Boolean(d.data().paidAt) || d.data().status === 'active').length;
    const totalUsers = usersSnap.size;
    const stickinessPct = mau > 0 ? Math.round((dau / mau) * 100) : 0;
    const paidConversionPct = totalUsers > 0 ? Number(((paidSubscribers / totalUsers) * 100).toFixed(2)) : 0;

    return NextResponse.json({
      success: true,
      generatedAt: new Date().toISOString(),
      growth: {
        totalUsers,
        newUsers7d,
        newUsers30d,
        referralSignups,
      },
      engagement: {
        dau,
        wau,
        mau,
        stickinessPct,
        totalPosts: postsSnap.size,
        posts7d,
        communities: communitiesCount.data().count,
        acceptedConnections: connectionsCount.data().count,
        mutualMatches: matchesCount.data().count,
        jobs: jobsCount.data().count,
        jobApplications: applicationsCount.data().count,
      },
      commercial: {
        paidSubscribers,
        paidAds,
        estimatedMRRUSD: paidMRR,
        paidConversionPct,
      },
    });
  } catch (err: any) {
    console.error('Error computing admin traction metrics:', err);
    return NextResponse.json({ error: err?.message || 'Failed to compute traction' }, { status: 500 });
  }
}
