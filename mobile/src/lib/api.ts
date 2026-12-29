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

export async function uploadMediaToCloudinary(
  uri: string,
  folder: 'posts' | 'avatars' | 'covers' | 'dating_photos' | 'dating_voice' | 'messages' | 'ads_media' | 'ads_logos',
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

  // 2. Upload file directly from native device URI to Cloudinary
  const filename =
    overrideName ||
    uri.split('/').pop() ||
    (resourceType === 'video' ? 'video.mp4' : resourceType === 'auto' ? 'voice.m4a' : 'photo.jpg');
  const match = /\.(\w+)$/.exec(filename);
  const ext = match ? match[1].toLowerCase() : resourceType === 'video' ? 'mp4' : resourceType === 'auto' ? 'm4a' : 'jpg';
  const mimeType =
    overrideMime ||
    (resourceType === 'video'
      ? `video/${ext === 'mov' ? 'quicktime' : ext}`
      : resourceType === 'auto'
        ? ext === 'pdf'
          ? 'application/pdf'
          : ext === 'm4a' || ext === 'mp4'
            ? 'audio/mp4'
            : ext === 'doc' || ext === 'docx'
              ? 'application/octet-stream'
              : `audio/${ext}`
        : `image/${ext === 'jpg' ? 'jpeg' : ext}`);

  const formData = new FormData();
  formData.append('file', { uri, name: filename, type: mimeType } as unknown as Blob);
  formData.append('api_key', apiKey);
  formData.append('timestamp', String(timestamp));
  formData.append('signature', signature);
  formData.append('folder', signedFolder);

  const controller = new AbortController();
  const timeoutId = setTimeout(
    () => controller.abort(),
    resourceType === 'video' ? 180000 : 45000
  );

  try {
    const uploadRes = await fetch(
      `https://api.cloudinary.com/v1_1/${cloudName}/${resourceType}/upload`,
      {
        method: 'POST',
        body: formData,
        signal: controller.signal,
      }
    );

    if (!uploadRes.ok) {
      throw new Error('Failed to upload media to Cloudinary.');
    }

    const data = await uploadRes.json();
    let finalUrl: string = data.secure_url;
    if (resourceType === 'image' && finalUrl.includes('/upload/')) {
      finalUrl = finalUrl.replace('/upload/', '/upload/q_auto,f_auto/');
    }
    return finalUrl;
  } finally {
    clearTimeout(timeoutId);
  }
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
