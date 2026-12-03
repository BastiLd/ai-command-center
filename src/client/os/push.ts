import { api } from '@/client/lib/api'

const b64ToBytes = (b64: string) => {
  const s = atob(
    (b64 + '='.repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/'),
  )
  return Uint8Array.from(s, (c) => c.charCodeAt(0))
}

/** Subscribes this browser to Web Push (needs the service worker; on iOS only in the installed app). */
export async function subscribePush(): Promise<void> {
  if (!('serviceWorker' in navigator) || !('PushManager' in window))
    throw new Error(
      'Web Push is not supported here (on iPhone: install the app to the home screen first).',
    )
  const perm = await Notification.requestPermission()
  if (perm !== 'granted') throw new Error('Notifications were not allowed.')
  const reg = await navigator.serviceWorker.ready
  const { publicKey } = await api<{ publicKey: string }>('/push/vapid')
  const sub =
    (await reg.pushManager.getSubscription()) ??
    (await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: b64ToBytes(publicKey),
    }))
  await api('/push/subscribe', { method: 'POST', body: JSON.stringify(sub.toJSON()) })
}
