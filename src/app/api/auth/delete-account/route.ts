import { NextResponse } from 'next/server';
import { adminDb, adminAuth } from '@/lib/firebase-admin';

async function deleteCollectionByQuery(
  collectionName: string,
  field: string,
  uid: string
) {
  if (!adminDb) return;
  const snap = await adminDb
    .collection(collectionName)
    .where(field, '==', uid)
    .get();

  if (snap.empty) return;

  for (let i = 0; i < snap.docs.length; i += 400) {
    const batch = adminDb.batch();
    snap.docs.slice(i, i + 400).forEach((docSnap) => batch.delete(docSnap.ref));
    await batch.commit();
  }
}

export async function POST(req: Request) {
  try {
    if (!adminAuth || !adminDb) {
      return NextResponse.json(
        { error: 'Server authentication service is not initialized.' },
        { status: 500 }
      );
    }

    const authHeader = req.headers.get('authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return NextResponse.json(
        { error: 'Unauthorized: Missing authentication token.' },
        { status: 401 }
      );
    }

    const token = authHeader.split('Bearer ')[1];
    let decodedToken;
    try {
      decodedToken = await adminAuth.verifyIdToken(token);
    } catch {
      return NextResponse.json(
        { error: 'Unauthorized: Session expired or invalid. Please log in again and retry.' },
        { status: 401 }
      );
    }

    const uid = decodedToken.uid;

    // 1. Purge user-owned records in Firestore
    await Promise.allSettled([
      deleteCollectionByQuery('posts', 'userId', uid),
      deleteCollectionByQuery('notifications', 'userId', uid),
      deleteCollectionByQuery('follows', 'followerId', uid),
      deleteCollectionByQuery('follows', 'followingId', uid),
      deleteCollectionByQuery('jobs', 'companyId', uid),
      adminDb.collection('users').doc(uid).delete(),
    ]);

    // 2. Delete the Firebase Auth account
    try {
      await adminAuth.deleteUser(uid);
    } catch (authErr: any) {
      if (authErr?.code !== 'auth/user-not-found') {
        throw authErr;
      }
    }

    return NextResponse.json({
      success: true,
      message: 'Your account and associated profile data have been permanently deleted.',
    });
  } catch (err: any) {
    console.error('Self-service account deletion error:', err);
    return NextResponse.json(
      { error: err?.message || 'Failed to delete account.' },
      { status: 500 }
    );
  }
}
