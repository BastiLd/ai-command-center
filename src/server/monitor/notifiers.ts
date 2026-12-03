import nodemailer from 'nodemailer'
import * as webpush from 'web-push'
import type { Db } from '../db'
import { kvGet, kvSet } from '../kv'
import type { Vault } from '../vault/vault'

/** Alert channels (decisions: in the app · web push · ntfy/Telegram/Discord · e-mail). Secrets live in the vault. */
export interface ChannelSettings {
  push: boolean
  ntfy: { enabled: boolean; url: string }
  telegram: { enabled: boolean; chatId: string }
  discord: { enabled: boolean }
  email: {
    enabled: boolean
    host: string
    port: number
    secure: boolean
    user: string
    from: string
    to: string
  }
}

export const CHANNELS_KEY = 'alerts.channels'
export const DEFAULT_CHANNELS: ChannelSettings = {
  push: false,
  ntfy: { enabled: false, url: 'https://ntfy.sh/' },
  telegram: { enabled: false, chatId: '' },
  discord: { enabled: false },
  email: { enabled: false, host: '', port: 587, secure: false, user: '', from: '', to: '' },
}
export const loadChannels = (db: Db): ChannelSettings => {
  const c = kvGet(db, CHANNELS_KEY, DEFAULT_CHANNELS)
  return {
    ...DEFAULT_CHANNELS,
    ...c,
    ntfy: { ...DEFAULT_CHANNELS.ntfy, ...c.ntfy },
    telegram: { ...DEFAULT_CHANNELS.telegram, ...c.telegram },
    discord: { ...DEFAULT_CHANNELS.discord, ...c.discord },
    email: { ...DEFAULT_CHANNELS.email, ...c.email },
  }
}

export interface AlertMessage {
  title: string
  body: string
  level: 'info' | 'warning' | 'critical'
}

/** VAPID keys for Web Push: public part in kv, private part in the vault. */
export function vapidKeys(db: Db, vault: Vault): { publicKey: string; privateKey: string } {
  const pub = kvGet(db, 'push.vapid', { publicKey: '' }).publicKey
  const priv = vault.get('vapid-private')
  if (pub && priv) return { publicKey: pub, privateKey: priv }
  const k = webpush.generateVAPIDKeys()
  kvSet(db, 'push.vapid', { publicKey: k.publicKey })
  vault.set('vapid-private', k.privateKey)
  return k
}

type Sender = (m: AlertMessage) => Promise<void>

export function channelSenders(
  db: Db,
  vault: Vault,
  fetchImpl: typeof fetch = fetch,
): Record<string, Sender> {
  const c = loadChannels(db)
  const senders: Record<string, Sender> = {}
  const post = async (url: string, init: RequestInit) => {
    const r = await fetchImpl(url, { ...init, signal: AbortSignal.timeout(10_000) })
    if (!r.ok) throw new Error(`HTTP ${r.status}`)
  }
  if (c.ntfy.enabled && c.ntfy.url) {
    senders.ntfy = (m) => {
      const token = vault.get('ntfy')
      return post(c.ntfy.url, {
        method: 'POST',
        body: m.body,
        headers: {
          Title: encodeURIComponent(m.title),
          Priority: m.level === 'critical' ? '5' : m.level === 'warning' ? '4' : '3',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      })
    }
  }
  if (c.telegram.enabled && c.telegram.chatId && vault.has('telegram')) {
    senders.telegram = (m) =>
      post(`https://api.telegram.org/bot${vault.get('telegram')}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: c.telegram.chatId, text: `${m.title}\n${m.body}` }),
      })
  }
  if (c.discord.enabled && vault.has('discord')) {
    senders.discord = (m) =>
      post(vault.get('discord')!, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: `**${m.title}**\n${m.body}`.slice(0, 1900) }),
      })
  }
  if (c.email.enabled && c.email.host && c.email.to) {
    senders.email = async (m) => {
      const t = nodemailer.createTransport({
        host: c.email.host,
        port: c.email.port,
        secure: c.email.secure,
        auth: c.email.user ? { user: c.email.user, pass: vault.get('smtp') ?? '' } : undefined,
      })
      await t.sendMail({
        from: c.email.from || c.email.user,
        to: c.email.to,
        subject: `[ACC] ${m.title}`,
        text: m.body,
      })
    }
  }
  if (c.push) {
    senders.push = async (m) => {
      const keys = vapidKeys(db, vault)
      webpush.setVapidDetails(
        'mailto:alerts@ai-command-center.invalid',
        keys.publicKey,
        keys.privateKey,
      )
      const subs = db.prepare('SELECT endpoint, data FROM push_subscriptions').all() as {
        endpoint: string
        data: string
      }[]
      await Promise.all(
        subs.map(async (s) => {
          try {
            await webpush.sendNotification(
              JSON.parse(s.data) as webpush.PushSubscription,
              JSON.stringify({ title: m.title, body: m.body }),
            )
          } catch (e) {
            const code = (e as { statusCode?: number }).statusCode
            if (code === 404 || code === 410)
              db.prepare('DELETE FROM push_subscriptions WHERE endpoint = ?').run(s.endpoint)
          }
        }),
      )
    }
  }
  return senders
}
