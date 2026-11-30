import { app } from '../firebase';
import { db } from '../firebase';
import { 
  collection, 
  addDoc, 
  query, 
  where, 
  getDocs,
  updateDoc,
  doc,
  serverTimestamp,
  orderBy,
  onSnapshot,
  arrayUnion
} from 'firebase/firestore';
import { getMessaging, getToken, isSupported } from 'firebase/messaging';

export interface Notification {
  id: string;
  userId: string;
  type: "match" | "message" | "connection" | "job" | "like" | "comment" | "mention" | "follow" | "subscription";
  title: string;
  message: string;
  read: boolean;
  createdAt: any;
  link?: string;
  targetId?: string;
  senderId?: string;
  senderName?: string;
  senderAvatar?: string;
}

export const createNotification = async (notification: Omit<Notification, 'id' | 'read' | 'createdAt'>) => {
  try {
    const notifRef = collection(db, 'notifications');
    const notificationData = {
      ...notification,
      read: false,
      createdAt: serverTimestamp()
    };

    // Firestore rejects undefined values, so omit optional fields that are undefined.
    const newNotif = Object.fromEntries(
      Object.entries(notificationData).filter(([, value]) => value !== undefined)
    );

    await addDoc(notifRef, newNotif);
    return { success: true };
  } catch (error) {
    console.error("Error creating notification:", error);
    return { success: false };
  }
};

export const subscribeToNotifications = (userId: string, callback: (notifications: Notification[]) => void) => {
  const notifRef = collection(db, 'notifications');
  const q = query(
    notifRef, 
    where('userId', '==', userId)
  );

  return onSnapshot(q, (snapshot) => {
    const notifications: Notification[] = [];
    snapshot.forEach((doc) => {
      notifications.push({ id: doc.id, ...doc.data() } as Notification);
    });

    // Sort in memory to avoid requiring a Firestore composite index
    notifications.sort((a, b) => {
      const timeA = (a.createdAt as any)?.toMillis?.() || 0;
      const timeB = (b.createdAt as any)?.toMillis?.() || 0;
      return timeB - timeA;
    });

    callback(notifications);
  }, (error) => {
    console.error("Notifications subscription error:", error);
  });
};

export const markNotificationAsRead = async (notificationId: string) => {
  try {
    const docRef = doc(db, 'notifications', notificationId);
    await updateDoc(docRef, { read: true });
    return { success: true };
  } catch (error) {
    console.error("Error marking notification read:", error);
    return { success: false };
  }
};

export const markAllNotificationsAsRead = async (userId: string) => {
  try {
    const notifRef = collection(db, 'notifications');
    const q = query(
      notifRef, 
      where('userId', '==', userId),
      where('read', '==', false)
    );
    const snapshot = await getDocs(q);
    
    const updates = snapshot.docs.map(docSnap => 
      updateDoc(doc(db, 'notifications', docSnap.id), { read: true })
    );
    await Promise.all(updates);
    return { success: true };
  } catch (error) {
    console.error("Error marking all read:", error);
    return { success: false };
  }
};

export const requestNotificationPermission = async (userId: string) => {
  try {
    const { isNativeMobile, registerNativePush } = await import('../mobile/capacitorBridge');
    if (isNativeMobile()) {
      return await registerNativePush(userId);
    }

    const supported = await isSupported();
    if (!supported) {
      console.log('Firebase Messaging is not supported in this browser.');
      return false;
    }

    if (!('Notification' in window)) {
      console.log('This browser does not support desktop notification');
      return false;
    }

    const permission = await Notification.requestPermission();
    if (permission === 'granted') {
      const registration = await navigator.serviceWorker.register(
        '/firebase-messaging-sw.js',
        { scope: '/firebase-cloud-messaging-push-scope' }
      );

      const messaging = getMessaging(app);
      const token = await getToken(messaging, {
        serviceWorkerRegistration: registration,
        vapidKey: process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY
      });

      if (token) {
        // Save the token to the user's document
        const userRef = doc(db, 'users', userId);
        await updateDoc(userRef, {
          fcmTokens: arrayUnion(token)
        });
        return true;
      }
    }
    return false;
  } catch (error) {
    console.error('An error occurred while requesting notification permission:', error);
    return false;
  }
};
