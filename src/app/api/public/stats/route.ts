import { NextResponse } from 'next/server';
import { adminDb } from '@/lib/firebase-admin';

export const revalidate = 300;

export async function GET() {
  try {
    if (!adminDb) {
      return NextResponse.json(
        { members: 0, connections: 0, jobs: 0, communities: 0, posts: 0 },
        { status: 200 }
      );
    }

    const [usersSnap, connectionsSnap, jobsSnap, communitiesSnap, postsSnap] =
      await Promise.all([
        adminDb.collection('users').count().get(),
        adminDb.collection('connections').where('status', '==', 'accepted').count().get(),
        adminDb.collection('jobs').count().get(),
        adminDb.collection('communities').count().get(),
        adminDb.collection('posts').count().get(),
      ]);

    const payload = {
      members: usersSnap.data().count,
      connections: connectionsSnap.data().count,
      jobs: jobsSnap.data().count,
      communities: communitiesSnap.data().count,
      posts: postsSnap.data().count,
      updatedAt: new Date().toISOString(),
    };

    return NextResponse.json(payload, {
      status: 200,
      headers: {
        'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600',
      },
    });
  } catch (err) {
    console.error('Error fetching public stats:', err);
    return NextResponse.json(
      { members: 0, connections: 0, jobs: 0, communities: 0, posts: 0 },
      { status: 200 }
    );
  }
}
