import {
  signInWithEmailAndPassword,
  signInWithCredential,
  GoogleAuthProvider,
  signOut,
  sendPasswordResetEmail,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { auth, db } from './firebase';
import { API_BASE_URL } from './api';
import { useAuthStore, type UserProfile } from '../store/useAuthStore';

export async function registerUser(params: {
  fullName: string;
  username: string;
  email: string;
  password: string;
  dob: string; // YYYY-MM-DD
  referralCode?: string;
  accountType?: 'standard' | 'employer';
}): Promise<{ success: boolean; error?: string }> {
  const cleanUsername = params.username
    .toLowerCase()
    .replace('@', '')
    .replace(/[^a-z0-9_]/g, '')
    .trim();

  if (params.fullName.trim().length < 2) {
    return { success: false, error: 'Please enter your full name.' };
  }
  if (cleanUsername.length < 3) {
    return { success: false, error: 'Username must be at least 3 characters.' };
  }
  if (!params.email.includes('@')) {
    return { success: false, error: 'Please enter a valid email address.' };
  }
  if (params.password.length < 8) {
    return { success: false, error: 'Password must be at least 8 characters.' };
  }

  try {
    // 1. Server-exclusive registration (per AGENTS.md)
    const res = await fetch(`${API_BASE_URL}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: params.email.trim().toLowerCase(),
        password: params.password,
        fullName: params.fullName.trim(),
        username: cleanUsername,
        referralCode: params.referralCode?.trim() || undefined,
        accountType: params.accountType || 'standard',
      }),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) {
      return {
        success: false,
        error: data.error || 'Registration failed. Please try again.',
      };
    }

    // 2. Establish native Firebase Auth session immediately
    const cred = await signInWithEmailAndPassword(
      auth,
      params.email.trim().toLowerCase(),
      params.password
    );

    // 3. Save verified Date of Birth to owner profile (non-destructive updateDoc)
    const userRef = doc(db, 'users', cred.user.uid);
    if (params.dob) {
      await updateDoc(userRef, { dob: params.dob }).catch(() => {});
    }

    // 4. Hydrate store immediately for instant transition
    try {
      const snap = await getDoc(userRef);
      if (snap.exists()) {
        useAuthStore.getState().setProfile(snap.data() as UserProfile);
      }
    } catch {
      // Auth listener in _layout will finish syncing
    }
    useAuthStore.getState().setUser(cred.user);
    useAuthStore.getState().setLoading(false);

    return { success: true };
  } catch (err) {
    return {
      success: false,
      error: (err as Error).message || 'Could not create account. Check your connection.',
    };
  }
}

/**
 * Ultra-fast native login:
 * - Single Firestore read (no duplicate getDoc!)
 * - Fire-and-forget lastLogin write (never blocks navigation!)
 * - Non-destructive: never writes a fallback profile on cache/network miss!
 */
export async function loginUser(
  emailOrUsername: string,
  password: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const input = emailOrUsername.trim();
    if (!input || !password) {
      return { success: false, error: 'Please enter your email/username and password.' };
    }

    let emailToUse = input;
    if (!input.includes('@')) {
      const cleanHandle = input.toLowerCase().replace('@', '');
      const q = query(collection(db, 'users'), where('username', '==', cleanHandle));
      const snap = await getDocs(q);
      if (!snap.empty) {
        const userEmail = snap.docs[0].data()?.email;
        if (typeof userEmail === 'string' && userEmail.includes('@')) {
          emailToUse = userEmail;
        }
      }
    }

    const cred = await signInWithEmailAndPassword(auth, emailToUse, password);
    const userRef = doc(db, 'users', cred.user.uid);

    // Single fast profile fetch
    const profileSnap = await getDoc(userRef).catch(() => null);
    if (profileSnap?.exists()) {
      const data = profileSnap.data() as UserProfile;
      if (data.isBanned) {
        await signOut(auth);
        return { success: false, error: 'Your account has been suspended due to policy violations.' };
      }
      useAuthStore.getState().setProfile(data);
    }

    // Non-blocking lastLogin update so login navigates in ~1 second
    void updateDoc(userRef, {
      lastLogin: serverTimestamp(),
      isOnline: true,
      lastSeen: serverTimestamp(),
    }).catch(() => {});

    useAuthStore.getState().setUser(cred.user);
    useAuthStore.getState().setLoading(false);

    return { success: true };
  } catch (err) {
    const code = (err as { code?: string })?.code || '';
    if (code.includes('invalid-credential') || code.includes('wrong-password') || code.includes('user-not-found')) {
      return { success: false, error: 'Incorrect email/username or password.' };
    }
    if (code.includes('too-many-requests')) {
      return { success: false, error: 'Too many attempts. Please wait a moment and try again.' };
    }
    if (code.includes('network-request-failed')) {
      return { success: false, error: 'No internet connection. Please check your network.' };
    }
    return { success: false, error: (err as Error).message || 'Unable to log in.' };
  }
}

export async function resetPassword(email: string): Promise<{ success: boolean; error?: string }> {
  try {
    await sendPasswordResetEmail(auth, email.trim().toLowerCase());
    return { success: true };
  } catch (err) {
    return { success: false, error: (err as Error).message || 'Could not send reset email.' };
  }
}

export async function signInWithGoogleIdToken(
  idToken: string,
  opts?: { referralCode?: string; accountType?: 'standard' | 'employer' }
): Promise<{ success: boolean; error?: string }> {
  try {
    const credential = GoogleAuthProvider.credential(idToken);
    const cred = await signInWithCredential(auth, credential);
    const firebaseToken = await cred.user.getIdToken();

    const res = await fetch(`${API_BASE_URL}/api/auth/google-onboard`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${firebaseToken}`,
      },
      body: JSON.stringify({
        referralCode: opts?.referralCode?.trim() || undefined,
        accountType: opts?.accountType || 'standard',
      }),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { success: false, error: data.error || 'Could not finalize Google Sign-In.' };
    }

    if (data.profile?.isBanned) {
      await signOut(auth);
      return { success: false, error: 'Your account has been suspended due to policy violations.' };
    }

    if (data.profile) {
      useAuthStore.getState().setProfile(data.profile as UserProfile);
    }
    useAuthStore.getState().setUser(cred.user);
    useAuthStore.getState().setLoading(false);
    return { success: true };
  } catch (err) {
    return { success: false, error: (err as Error).message || 'Google Sign-In failed.' };
  }
}

export async function logoutUser(): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (uid) {
    void updateDoc(doc(db, 'users', uid), { isOnline: false }).catch(() => {});
  }
  await signOut(auth).catch(() => {});
  useAuthStore.getState().logoutState();
}
