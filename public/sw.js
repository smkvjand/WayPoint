// WayPoint Intent-Routing Engine Service Worker
// Enables reliable background notifications and device lock screen push alerts

self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SHOW_NOTIFICATION') {
    const { title, body, icon, tag, data } = event.data;
    
    event.waitUntil(
      self.registration.showNotification(title, {
        body: body,
        icon: icon || '/compass.png',
        badge: '/favicon.ico',
        tag: tag || 'waypoint',
        vibrate: [300, 100, 300, 100, 300],
        data: data || {},
        requireInteraction: true,
        actions: [
          { action: 'open', title: 'Open WayPoint' },
          { action: 'dismiss', title: 'Dismiss' }
        ]
      })
    );
  }
});

// Handle custom action clicks on lockscreen & alert banners
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  
  if (event.action === 'open' || !event.action) {
    event.waitUntil(
      self.clients.matchAll({ type: 'window', includeUncontrolled: true })
        .then((clientList) => {
          for (const client of clientList) {
            if (client.url && 'focus' in client) {
              return client.focus();
            }
          }
          if (self.clients.openWindow) {
            return self.clients.openWindow('/');
          }
        })
    );
  }
});
