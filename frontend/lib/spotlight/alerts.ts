import 'server-only';
import { createHash } from 'node:crypto';
import webpush from 'web-push';
import { Alerts, type AlertSubscription } from '@/models/Spotlight';
import { SUPPORT_EMAIL } from '@/lib/site';

// Browser push (Web Push with VAPID keys) and email (Resend). Each one does nothing until its keys are set.

export type Message = { title: string; body: string; url?: string; tag?: string };

let configured: boolean | null = null;
function pushReady() {
    if (configured !== null) return configured;
    const pub = process.env.VAPID_PUBLIC_KEY?.trim(),
        priv = process.env.VAPID_PRIVATE_KEY?.trim();
    configured = !!pub && !!priv;
    if (configured) webpush.setVapidDetails(process.env.VAPID_SUBJECT?.trim() || 'mailto:' + SUPPORT_EMAIL, pub!, priv!);
    return configured;
}
// Public key the browser needs to subscribe; undefined while push is not set up
export const pushKey = () => (pushReady() ? process.env.VAPID_PUBLIC_KEY!.trim() : undefined);

const idFor = (endpoint: string) => createHash('sha256').update(endpoint).digest('hex');

export async function subscribe(sub: { endpoint: string; keys: { p256dh: string; auth: string } }, user?: string, rounds = true) {
    await Alerts.updateOne(
        { _id: idFor(sub.endpoint) },
        {
            $set: { endpoint: sub.endpoint, keys: sub.keys, rounds, ...(user ? { user } : {}) },
            $setOnInsert: { created: Date.now() },
        },
        { upsert: true },
    );
}
export async function unsubscribe(endpoint: string) {
    await Alerts.deleteOne({ _id: idFor(endpoint) });
}

async function deliver(list: AlertSubscription[], message: Message) {
    if (!pushReady() || !list.length) return 0;
    const payload = JSON.stringify(message);
    let sent = 0;
    // Small batches keep a big audience from opening thousands of connections at once
    for (let i = 0; i < list.length; i += 50) {
        await Promise.all(
            list.slice(i, i + 50).map(async (s) => {
                try {
                    await webpush.sendNotification({ endpoint: s.endpoint, keys: s.keys }, payload, {
                        TTL: 900,
                        urgency: 'high',
                        topic: message.tag?.slice(0, 32),
                    });
                    sent++;
                } catch (e) {
                    const code = (e as { statusCode?: number }).statusCode;
                    // The browser dropped this subscription: forget it
                    if (code === 404 || code === 410) await Alerts.deleteOne({ _id: s._id });
                    else console.error('[alerts] push failed', code ?? (e as Error).message);
                }
            }),
        );
    }
    return sent;
}
export async function pushToUser(user: string, message: Message) {
    if (!pushReady()) return 0;
    return deliver(await Alerts.find({ user }).limit(20).lean<AlertSubscription[]>(), message);
}
export async function pushToAll(message: Message) {
    if (!pushReady()) return 0;
    return deliver(await Alerts.find({ rounds: true }).limit(20000).lean<AlertSubscription[]>(), message);
}

// Transactional email through Resend's HTTP API
export async function email(to: string, subject: string, text: string) {
    const key = process.env.RESEND_API_KEY?.trim();
    if (!key || !to.includes('@')) return false;
    try {
        const r = await fetch('https://api.resend.com/emails', {
            method: 'POST',
            headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
            body: JSON.stringify({
                from: process.env.EMAIL_FROM?.trim() || 'DevRecap <spotlight@devrecap.site>',
                to: [to],
                subject,
                text,
            }),
        });
        if (!r.ok) console.error('[alerts] email failed', r.status);
        return r.ok;
    } catch (e) {
        console.error('[alerts] email failed', (e as Error).message);
        return false;
    }
}
