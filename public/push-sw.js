/**
 * ==============================================================================
 * WEB PUSH HANDLER (IMPORTED BY WORKBOX SERVICE WORKER)
 * ==============================================================================
 * Được nạp qua workbox.importScripts('/push-sw.js') trong vite.config.ts
 * để không bao giờ bị vite-plugin-pwa ghi đè khi build production hay dev.
 */

self.addEventListener('push', (event) => {
  let data = {
    title: 'Mặt trận Tổ quốc Phường Bình Tiên',
    body: 'Bạn có thông báo mới từ Ban Thường trực.',
  };

  if (event.data) {
    try {
      data = event.data.json();
    } catch (e) {
      data.body = event.data.text();
    }
  }

  const title = data.title || data.tieu_de || 'Thông báo Mặt trận';
  let bodyText = data.body || data.noi_dung || '';
  if (data.dia_diem && !bodyText.includes(data.dia_diem)) {
    bodyText += `\n📍 Địa điểm: ${data.dia_diem}`;
  }

  const options = {
    body: bodyText,
    icon: data.icon || '/pwa-192x192.png',
    badge: data.badge || '/pwa-192x192.png',
    vibrate: [200, 100, 200, 100, 300],
    tag: data.id ? String(data.id) : `notif-${Date.now()}`,
    renotify: true,
    requireInteraction: true,
    data: {
      url: data.data?.url || data.url || '/',
      id: data.data?.id || data.id,
      notification: data,
    },
  };

  const notifyClients = self.clients
    .matchAll({ type: 'window', includeUncontrolled: true })
    .then((clientList) => {
      for (const client of clientList) {
        client.postMessage({
          type: 'PUSH_RECEIVED',
          notification: {
            id: options.tag,
            title,
            body: bodyText,
            tieu_de: title,
            noi_dung: data.noi_dung || data.body || '',
            dia_diem: data.dia_diem || '',
            thoi_gian_gui: data.thoi_gian_gui || '',
            created_at: new Date().toISOString(),
          },
        });
      }
    });

  event.waitUntil(Promise.all([self.registration.showNotification(title, options), notifyClients]));
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SHOW_NOTIFICATION') {
    const { title, options } = event.data;
    const finalOptions = {
      body: options?.body || '',
      icon: options?.icon || '/pwa-192x192.png',
      badge: options?.badge || '/pwa-192x192.png',
      vibrate: [200, 100, 200, 100, 300],
      tag: options?.tag || `msg-${Date.now()}`,
      renotify: true,
      requireInteraction: false,
      data: options?.data || { url: '/' },
    };

    const notifyClients = self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((clientList) => {
        for (const client of clientList) {
          client.postMessage({
            type: 'PUSH_RECEIVED',
            notification: options?.data?.notification || {
              id: finalOptions.tag,
              title: title || 'Thông báo Mặt trận',
              body: finalOptions.body,
              tieu_de: title || 'Thông báo Mặt trận',
              noi_dung: finalOptions.body,
              created_at: new Date().toISOString(),
            },
          });
        }
      });

    event.waitUntil(
      Promise.all([
        self.registration.showNotification(title || 'Thông báo Mặt trận', finalOptions),
        notifyClients,
      ])
    );
  }
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = event.notification?.data?.url || '/';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if (client.url && 'focus' in client) {
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    })
  );
});
