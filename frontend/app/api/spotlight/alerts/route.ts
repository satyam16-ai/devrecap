import { NextResponse } from 'next/server';
import { z } from 'zod';
import connect from '@/lib/mongodb';
import { rateLimit } from '@/lib/ratelimit';
import { getUserIdFromRequest } from '@/lib/verifyFirebaseToken';
import { subscribe, unsubscribe } from '@/lib/spotlight/alerts';

// Browser alerts for Spotlight. Anyone can subscribe to "new round" alerts.
// When the subscriber is signed in, the same browser also gets alerts about their own bids.
const endpoint = z
    .url()
    .max(1000)
    .refine((u) => u.startsWith('https://'));
const subscription = z.object({
    endpoint,
    keys: z.object({ p256dh: z.string().min(16).max(200), auth: z.string().min(8).max(100) }),
});
const json = (data: unknown, status = 200) => NextResponse.json(data, { status, headers: { 'Cache-Control': 'private, no-store' } });

export async function POST(req: Request) {
    const limited = rateLimit(req, 'spotlight-alerts', 12, 60000);
    if (limited) return limited;
    const parsed = z
        .object({ subscription, rounds: z.boolean().default(true) })
        .safeParse(await req.json().catch(() => null));
    if (!parsed.success) return json({ error: 'Check the submitted values.' }, 400);
    try {
        const user = await getUserIdFromRequest(req);
        await connect();
        await subscribe(parsed.data.subscription, user ?? undefined, parsed.data.rounds);
        return json({ ok: true });
    } catch (e) {
        console.error('[alerts] subscribe failed', e instanceof Error ? e.message : 'unknown');
        return json({ error: 'Alerts are temporarily unavailable.' }, 503);
    }
}
export async function DELETE(req: Request) {
    const limited = rateLimit(req, 'spotlight-alerts', 12, 60000);
    if (limited) return limited;
    const parsed = z.object({ endpoint }).safeParse(await req.json().catch(() => null));
    if (!parsed.success) return json({ error: 'Check the submitted values.' }, 400);
    try {
        await connect();
        await unsubscribe(parsed.data.endpoint);
        return json({ ok: true });
    } catch {
        return json({ error: 'Alerts are temporarily unavailable.' }, 503);
    }
}
