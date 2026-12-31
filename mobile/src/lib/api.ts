import * as FileSystem from 'expo-file-system/legacy';
import { auth } from './firebase';

export const API_BASE_URL = (
  process.env.EXPO_PUBLIC_API_BASE_URL || 'https://rhockstarconnect.com'
).replace(/\/+$/, '');

export async function getAuthHeader(): Promise<Record<string, string>> {
  const user = auth.currentUser;
  if (!user) return {};
  try {
    const token = await user.getIdToken();
    return { Authorization: `Bearer ${token}` };
  } catch {
    return {};
  }
}

/**
 * Native multipart uploader using expo-file-system/legacy FileSystem.uploadAsync.
 * Completely eliminates React Native 0.88 / Expo 58 WinterCG FormData
 * "Unsupported format for DataPart implementation" errors on Android & iOS,
 * and streams large images, 5-minute videos, voice notes, and PDFs directly from disk.
 */
export async function uploadMediaToCloudinary(
  uri: string,
  folder:
    | 'posts'
    | 'avatars'
    | 'covers'
    | 'resumes'
    | 'dating_photos'
    | 'dating_voice'
    | 'dating'
    | 'messages'
    | 'ads_media'
    | 'ads_logos'
    | 'ads',
  resourceType: 'image' | 'video' | 'auto' = 'image',
  chatId?: string,
  overrideName?: string,
  overrideMime?: string
): Promise<string> {
  const headers = await getAuthHeader();
  if (!headers.Authorization) {
    throw new Error('Please log in before uploading media.');
  }

  // 1. Get cryptographic signature from Rhockstar server
  const sigRes = await fetch(`${API_BASE_URL}/api/cloudinary/sign`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...headers,
    },
    body: JSON.stringify({
      folder,
      ...(chatId ? { chatId } : {}),
    }),
  });

  if (!sigRes.ok) {
    const errData = await sigRes.json().catch(() => ({}));
    throw new Error(errData.error || `Upload signature error (${sigRes.status})`);
  }

  const { signature, timestamp, folder: signedFolder } = await sigRes.json();
  const cloudName = process.env.EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.EXPO_PUBLIC_CLOUDINARY_API_KEY;

  if (!cloudName || !apiKey || !signature || !timestamp || !signedFolder) {
    throw new Error('Cloudinary upload configuration is missing.');
  }

  // 2. Ensure Android content:// URIs are copied to cache as file:// for OkHttp multipart reliability
  let uploadUri = uri;
  const filename =
    overrideName ||
    uri.split('/').pop()?.split('?')[0] ||
    (resourceType === 'video' ? 'video.mp4' : resourceType === 'auto' ? 'file.m4a' : 'photo.jpg');
  const match = /\.(\w+)$/.exec(filename);
  const ext = match
    ? match[1].toLowerCase()
    : resourceType === 'video'
      ? 'mp4'
      : resourceType === 'auto'
        ? 'm4a'
        : 'jpg';

  const mimeType =
    overrideMime ||
    (resourceType === 'video'
      ? `video/${ext === 'mov' ? 'quicktime' : ext}`
      : resourceType === 'auto'
        ? ext === 'pdf'
          ? 'application/pdf'
          : ext === 'm4a' || ext === 'mp4'
            ? 'audio/mp4'
            : ext === 'mp3'
              ? 'audio/mpeg'
              : ext === 'doc' || ext === 'docx'
                ? 'application/octet-stream'
                : `audio/${ext}`
        : `image/${ext === 'jpg' ? 'jpeg' : ext}`);

  if (uri.startsWith('content://') && FileSystem.cacheDirectory) {
    try {
      const localCopy = `${FileSystem.cacheDirectory}upload_${Date.now()}_${Math.random().toString(36).slice(2, 7)}.${ext}`;
      await FileSystem.copyAsync({ from: uri, to: localCopy });
      uploadUri = localCopy;
    } catch {
      // Fallback to original content:// URI if copy fails
    }
  }

  // 3. Upload directly from native filesystem (no JS FormData { uri, name, type }!)
  const endpoint = `https://api.cloudinary.com/v1_1/${cloudName}/${resourceType}/upload`;
  const uploadResult = await FileSystem.uploadAsync(endpoint, uploadUri, {
    httpMethod: 'POST',
    uploadType: FileSystem.FileSystemUploadType.MULTIPART,
    fieldName: 'file',
    mimeType,
    parameters: {
      api_key: String(apiKey),
      timestamp: String(timestamp),
      signature: String(signature),
      folder: String(signedFolder),
    },
  });

  if (uploadResult.status < 200 || uploadResult.status >= 300) {
    let errMsg = `Upload failed (${uploadResult.status})`;
    try {
      const parsed = JSON.parse(uploadResult.body || '{}');
      if (parsed?.error?.message) errMsg = parsed.error.message;
    } catch {
      // ignore JSON parse error
    }
    throw new Error(errMsg);
  }

  const data = JSON.parse(uploadResult.body || '{}');
  let finalUrl: string = data.secure_url || '';
  if (!finalUrl) {
    throw new Error('Upload succeeded but Cloudinary returned no media URL.');
  }
  if (resourceType === 'image' && finalUrl.includes('/upload/')) {
    finalUrl = finalUrl.replace('/upload/', '/upload/q_auto,f_auto/');
  }
  return finalUrl;
}

export async function dispatchPushNotification(params: {
  userId: string;
  title: string;
  body: string;
  icon?: string;
  url?: string;
}): Promise<void> {
  try {
    const headers = await getAuthHeader();
    if (!headers.Authorization) return;
    await fetch(`${API_BASE_URL}/api/notify`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...headers,
      },
      body: JSON.stringify(params),
    });
  } catch {
    // Non-fatal push error
  }
}

export async function deleteAccountOnServer(): Promise<{ success: boolean; error?: string }> {
  try {
    const user = auth.currentUser;
    if (!user) return { success: false, error: 'Please sign in again before deleting your account.' };
    const idToken = await user.getIdToken(true);
    const res = await fetch(`${API_BASE_URL}/api/auth/delete-account`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { success: false, error: data.error || 'Failed to delete account.' };
    }
    return { success: true };
  } catch (err) {
    return { success: false, error: (err as Error).message || 'Network error.' };
  }
}

export async function fetchAdminTraction() {
  const headers = await getAuthHeader();
  const res = await fetch(`${API_BASE_URL}/api/admin/traction`, { headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Failed to load traction metrics');
  return data;
}

export async function resetAdminReferrals(uid?: string) {
  const headers = await getAuthHeader();
  const res = await fetch(`${API_BASE_URL}/api/admin/referrals/reset`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(uid ? { mode: 'single', targetUid: uid } : { mode: 'all' }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Failed to reset referrals');
  return data;
}

export async function hardDeleteUserAdmin(targetUid: string) {
  const headers = await getAuthHeader();
  const res = await fetch(`${API_BASE_URL}/api/admin/users/delete`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify({ targetUid }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Failed to delete user');
  return data;
}

export async function fetchOrphanUsersAdmin() {
  const headers = await getAuthHeader();
  const res = await fetch(`${API_BASE_URL}/api/admin/users/orphans`, { headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Failed to scan orphan accounts');
  return data;
}

export async function manageOrphanUsersAdmin(action: 'purge' | 'heal', uids: string[]) {
  const headers = await getAuthHeader();
  const res = await fetch(`${API_BASE_URL}/api/admin/users/orphans`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify({ action, uids }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Failed to ${action} orphan accounts`);
  return data;
}

export async function purgeOrphanUsersAdmin(uids: string[]) {
  return manageOrphanUsersAdmin('purge', uids);
}

export async function healOrphanUsersAdmin(uids: string[]) {
  return manageOrphanUsersAdmin('heal', uids);
}

export async function claimReferralReward(tierId: string) {
  const headers = await getAuthHeader();
  const res = await fetch(`${API_BASE_URL}/api/referrals/claim`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify({ tierId }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Failed to claim referral reward');
  return data;
}

export interface PublicPlatformStats {
  totalMembers?: number;
  totalCommunities?: number;
  totalJobs?: number;
  totalPosts?: number;
}

export async function fetchPublicStats(): Promise<PublicPlatformStats | null> {
  try {
    const res = await fetch(`${API_BASE_URL}/api/public/stats`);
    if (!res.ok) return null;
    const data = await res.json().catch(() => null);
    return data;
  } catch {
    return null;
  }
}
