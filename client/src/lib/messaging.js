// ─────────────────────────────────────────────────────────
// Web Push & Firebase Cloud Messaging (FCM) Helper
// Requests browser notification permission, registers FCM token
// when live Firebase + VAPID key are configured, and stores token on user profile.
// ─────────────────────────────────────────────────────────
import { getMessaging, getToken, isSupported } from 'firebase/messaging';
import app, { db } from './firebase';
import { appDoc as doc, appUpdateDoc as updateDoc, isMockMode } from './dataService';

export async function requestPushPermission(userId) {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    throw new Error('This browser does not support desktop/mobile push notifications.');
  }

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    throw new Error('Notification permission was denied.');
  }

  const vapidKey = import.meta.env.VITE_FIREBASE_VAPID_KEY;

  // Demo mode or missing VAPID key -> browser notification permission granted locally
  if (isMockMode || !vapidKey) {
    if (userId) {
      await updateDoc(doc(db, 'users', userId), {
        pushEnabled: true,
      });
    }
    new Notification('Campus Connect Alerts Enabled', {
      body: 'You will receive campus announcements and placement drive alerts.',
      icon: '/favicon.svg',
    });
    return { mode: 'browser-local', token: null };
  }

  // Live Firebase Cloud Messaging flow
  const supported = await isSupported();
  if (!supported) {
    throw new Error('Firebase Messaging is not supported in this browser.');
  }

  const registration = await navigator.serviceWorker.register('/firebase-messaging-sw.js');
  const messaging = getMessaging(app);
  const token = await getToken(messaging, {
    vapidKey,
    serviceWorkerRegistration: registration,
  });

  if (token && userId) {
    await updateDoc(doc(db, 'users', userId), {
      fcmToken: token,
      pushEnabled: true,
    });
  }

  return { mode: 'fcm', token };
}
