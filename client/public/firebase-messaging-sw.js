// ─────────────────────────────────────────────────────────
// Firebase Cloud Messaging Background Service Worker
// Handles incoming push notifications when the app is in the background.
// ─────────────────────────────────────────────────────────
/* eslint-disable no-undef */
importScripts('https://www.gstatic.com/firebasejs/10.12.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.12.0/firebase-messaging-compat.js');

self.addEventListener('push', (event) => {
  if (!event.data) return;

  try {
    const payload = event.data.json();
    const title = payload?.notification?.title || 'Campus Connect';
    const options = {
      body: payload?.notification?.body || 'New campus update available.',
      icon: '/favicon.svg',
      badge: '/favicon.svg',
      data: payload?.data || {},
    };
    event.waitUntil(self.registration.showNotification(title, options));
  } catch {
    const text = event.data.text();
    event.waitUntil(
      self.registration.showNotification('Campus Connect', {
        body: text,
        icon: '/favicon.svg',
      })
    );
  }
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) return client.focus();
      }
      if (clients.openWindow) return clients.openWindow('/notifications');
    })
  );
});
