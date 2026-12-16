/// <reference lib="webworker" />
import { clientsClaim } from 'workbox-core';
import { ExpirationPlugin } from 'workbox-expiration';
import { precacheAndRoute, cleanupOutdatedCaches } from 'workbox-precaching';
import { registerRoute } from 'workbox-routing';
import { CacheFirst } from 'workbox-strategies';

declare let self: ServiceWorkerGlobalScope & { __WB_MANIFEST: Array<{ url: string; revision?: string | null }> };

precacheAndRoute(self.__WB_MANIFEST);
cleanupOutdatedCaches();
clientsClaim();

self.addEventListener('install', event => {
  event.waitUntil(self.skipWaiting());
});

registerRoute(
  ({ url }) => url.origin === 'https://fonts.googleapis.com' || url.origin === 'https://fonts.gstatic.com',
  new CacheFirst({
    cacheName: 'herlife-fonts',
    plugins: [new ExpirationPlugin({ maxEntries: 12, maxAgeSeconds: 60 * 60 * 24 * 365 })],
  }),
);

self.addEventListener('push', event => {
  const payload = event.data?.json() as {
    title?: string;
    body?: string;
    url?: string;
    reminder_key?: string;
  } | undefined;

  event.waitUntil(self.registration.showNotification(payload?.title ?? 'HERLIFE', {
    body: payload?.body ?? 'A gentle cycle reminder is ready.',
    icon: '/favicon.svg',
    badge: '/favicon.svg',
    tag: payload?.reminder_key ?? 'herlife-period-reminder',
    data: { url: payload?.url ?? '/app/health/period' },
  }));
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  const rawUrl = (event.notification.data as { url?: string } | undefined)?.url ?? '/app/health/period';
  const target = new URL(rawUrl, self.location.origin);
  if (target.origin !== self.location.origin) return;

  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const existing = windows.find(client => 'focus' in client);
    if (existing && 'focus' in existing) {
      await existing.navigate(target.href);
      await existing.focus();
      return;
    }
    await self.clients.openWindow(target.href);
  })());
});
