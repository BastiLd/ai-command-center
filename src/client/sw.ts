/* Service worker: precached app shell (offline UI + local tools), SPA navigation fallback, Web Push.
   API responses are never cached (they may contain personal data). */
import {
  cleanupOutdatedCaches,
  createHandlerBoundToURL,
  precacheAndRoute,
} from 'workbox-precaching'
import { NavigationRoute, registerRoute } from 'workbox-routing'

interface SwScope {
  registration: {
    showNotification(title: string, options?: NotificationOptions): Promise<void>
    scope: string
  }
  clients: {
    matchAll(o: {
      type: 'window'
      includeUncontrolled: boolean
    }): Promise<{ url: string; focus(): Promise<unknown> }[]>
    openWindow(url: string): Promise<unknown>
    claim(): Promise<void>
  }
  skipWaiting(): Promise<void>
  addEventListener(
    type: string,
    fn: (e: {
      waitUntil(p: Promise<unknown>): void
      data?: { json(): unknown }
      notification?: { close(): void }
    }) => void,
  ): void
}
const sw = self as unknown as SwScope

sw.addEventListener('install', () => void sw.skipWaiting())
sw.addEventListener('activate', (e) => e.waitUntil(sw.clients.claim()))

cleanupOutdatedCaches()
// workbox replaces the literal `self.__WB_MANIFEST` with the precache list at build time
// @ts-expect-error not part of the DOM typings
precacheAndRoute(self.__WB_MANIFEST)
registerRoute(
  new NavigationRoute(createHandlerBoundToURL('index.html'), { denylist: [/^\/api\//] }),
)

sw.addEventListener('push', (e) => {
  let data: { title?: string; body?: string } = {}
  try {
    data = (e.data?.json() as typeof data) ?? {}
  } catch {
    // plain text payloads are ignored
  }
  e.waitUntil(
    sw.registration.showNotification(data.title ?? 'AI Command Center', {
      body: data.body ?? '',
      icon: 'icons/icon-192.png',
      badge: 'icons/icon-192.png',
      tag: 'acc-alert',
    }),
  )
})

sw.addEventListener('notificationclick', (e) => {
  e.notification?.close()
  e.waitUntil(
    sw.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      const open = list.find((c) => c.url.startsWith(sw.registration.scope))
      return open ? open.focus() : sw.clients.openWindow(sw.registration.scope)
    }),
  )
})
