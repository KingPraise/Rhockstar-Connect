import * as FileSystem from 'expo-file-system/legacy';
import * as MediaLibrary from 'expo-media-library';
import * as Haptics from 'expo-haptics';
import { Alert, Linking } from 'react-native';

function inferExtension(url: string, fallback: string): string {
  const clean = url.split('?')[0].split('#')[0];
  const m = /\.([a-zA-Z0-9]{2,5})$/.exec(clean);
  if (m) {
    const ext = m[1].toLowerCase();
    if (['jpg', 'jpeg', 'png', 'webp', 'gif', 'mp4', 'mov', 'webm', 'm4a', 'mp3', 'pdf'].includes(ext)) {
      return ext === 'jpeg' ? 'jpg' : ext;
    }
  }
  return fallback;
}

export async function saveMediaToGallery(
  rawUrl: string,
  kind: 'image' | 'video' | 'file' = 'image'
): Promise<boolean> {
  if (!rawUrl) return false;

  if (kind === 'file') {
    try {
      await Linking.openURL(rawUrl);
      return true;
    } catch {
      Alert.alert('Open Failed', 'Could not open this document.');
      return false;
    }
  }

  try {
    // Request write-only gallery permission so Android 13+ allows saving cleanly!
    const perm = await MediaLibrary.requestPermissionsAsync(true);
    if (!perm.granted) {
      Alert.alert(
        'Permission Needed',
        'Please allow Photos & Media permission in your phone settings to save media.'
      );
      return false;
    }

    const dir = FileSystem.cacheDirectory || FileSystem.documentDirectory;
    if (!dir) {
      await Linking.openURL(rawUrl);
      return true;
    }

    // Handle Cloudinary URLs: swap f_auto to real format so Android MediaStore accepts it!
    let downloadUrl = rawUrl;
    if (kind === 'image' && downloadUrl.includes('cloudinary.com') && downloadUrl.includes('/upload/q_auto,f_auto/')) {
      downloadUrl = downloadUrl.replace('/upload/q_auto,f_auto/', '/upload/f_jpg,q_92/');
    }

    const ext = inferExtension(downloadUrl, kind === 'video' ? 'mp4' : 'jpg');
    const localUri = `${dir}rhockstar_${Date.now()}.${ext}`;

    if (downloadUrl.startsWith('data:')) {
      const base64Part = downloadUrl.split(',')[1] || '';
      await FileSystem.writeAsStringAsync(localUri, base64Part, {
        encoding: FileSystem.EncodingType.Base64,
      });
    } else {
      const result = await FileSystem.downloadAsync(downloadUrl, localUri);
      if (result.status < 200 || result.status >= 300) {
        throw new Error(`HTTP ${result.status}`);
      }
    }

    await MediaLibrary.saveToLibraryAsync(localUri);
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    Alert.alert('Saved!', kind === 'video' ? 'Video saved to your gallery.' : 'Picture saved to your gallery.');
    return true;
  } catch (err) {
    Alert.alert(
      'Download Failed',
      (err as Error).message || 'Could not save this file. Tap Open in Browser to download manually.',
      [
        { text: 'Open in Browser', onPress: () => void Linking.openURL(rawUrl) },
        { text: 'OK', style: 'cancel' },
      ]
    );
    return false;
  }
}
