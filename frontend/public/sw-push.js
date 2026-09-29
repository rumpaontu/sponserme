/* Service Worker for SponsorMe Push Notifications */

self.addEventListener('push', function(event) {
  let data = { title: 'SponsorMe', body: 'You have a new notification' };
  
  try {
    if (event.data) {
      data = event.data.json();
    }
  } catch (e) {
    if (event.data) {
      data.body = event.data.text();
    }
  }

  const options = {
    body: data.body || '',
    icon: '/logo192.png',
    badge: '/logo192.png',
    vibrate: [100, 50, 100],
    data: { url: '/' },
    actions: [{ action: 'open', title: 'Open SponsorMe' }]
  };

  event.waitUntil(
    self.registration.showNotification(data.title || 'SponsorMe', options)
  );
});

/* eslint-disable no-restricted-globals */
self.addEventListener('notificationclick', function(event) {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function(clientList) {
      for (let client of clientList) {
        if (client.url.includes(self.location.origin) && 'focus' in client) {
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow('/');
      }
    })
  );
});
