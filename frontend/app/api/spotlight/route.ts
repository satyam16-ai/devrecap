import { NextResponse } from 'next/server';
import { z } from 'zod';
import connect from '@/lib/mongodb';
import { rateLimit } from '@/lib/ratelimit';
import { getUserIdFromRequest } from '@/lib/verifyFirebaseToken';
import {
    account,
    checkout,
    configure,
    featured,
    isAdmin,
    moderate,
    place,
    publicBoard,
    report,
    verify,
    current,
} from '@/lib/spotlight/service';
import { Configs, Payments, Reports, Rounds } from '@/models/Spotlight';
import Purchase from '@/models/Purchase';
import { Rule } from '@/lib/spotlight/engine';
import { renderCard } from '@/lib/cards/render';
import { loadUploadDataUrl } from '@/lib/uploads';
import { TTLCache } from '@/lib/cache';
import sharp from 'sharp';

const ref = z.string().regex(/^(test|live)-\d{13}_(?:[1-9]|1\d|20)$/);
const prices = z.array(z.number().int().min(100).max(10000000)).length(20);
const body = z.discriminatedUnion('action', [
    z.object({
        action: z.literal('bid'),
        position: z.number().int().min(1).max(20),
        card: z.string(),
        round: z.string(),
        amount: z.number().int(),
        consent: z.literal(true),
    }),
    z.object({ action: z.literal('checkout'), bid: z.uuid() }),
    z.object({
        action: z.literal('verify'),
        bid: z.uuid(),
        razorpay_order_id: z.string(),
        razorpay_payment_id: z.string(),
        razorpay_signature: z.string(),
    }),
    z.object({ action: z.literal('report'), ref, reason: z.string().trim().min(4).max(300) }),
    z.object({ action: z.literal('resolve'), id: z.string().length(64) }),
    z.object({ action: z.literal('moderate'), ref, hidden: z.boolean() }),
    z.object({
        action: z.literal('settings'),
        settings: z.object({
            opening: prices,
            steps: prices,
            lead: z.number().int().min(30).max(480),
            window: z.number().int().min(5).max(60),
            duration: z.number().int().min(1).max(23),
            paused: z.boolean(),
        }),
    }),
]);
const cache = new TTLCache<Buffer>(100, 600000);
const json = (data: unknown, status = 200) =>
    NextResponse.json(data, { status, headers: { 'Cache-Control': 'private, no-store' } });
function failure(e: unknown) {
    if (e instanceof Rule) return json({ error: e.message }, 409);
    console.error('Spotlight request failed', e instanceof Error ? e.message : 'unknown');
    return json({ error: 'Spotlight is temporarily unavailable.' }, 503);
}
export async function GET(req: Request) {
    const limited = rateLimit(req, 'spotlight', 100, 60000);
    if (limited) return limited;
    const q = new URL(req.url).searchParams;
    try {
        const view = q.get('view');
        if (!view && !process.env.MONGODB_URI) return json(await publicBoard(false));
        const user = view && view !== 'card' ? await getUserIdFromRequest(req) : null;
        if (view && view !== 'card' && !user) return json({ error: 'Sign in to continue.' }, 401);
        if (view === 'admin' && (!user || !isAdmin(user))) return json({ error: 'Administrator access required.' }, 403);
        await connect();
        if (!view) return json(await publicBoard(true));
        if (view === 'card') {
            const id = ref.safeParse(q.get('id'));
            const p = id.success ? await featured(id.data) : null;
            if (!p) return json({ error: 'Card unavailable.' }, 404);
            const data = await cache.getOrLoad(String(p._id), async () => {
                const bgImage = p.config.uploadId ? await loadUploadDataUrl(p.config.uploadId) : null;
                return sharp(await renderCard(p.config, { stats: p.stats, bgImage }, true, p.rendererVersion))
                    .resize(480)
                    .webp()
                    .toBuffer();
            });
            return new Response(new Uint8Array(data), { headers: { 'Content-Type': 'image/webp', 'Cache-Control': 'no-store' } });
        }
        if (!user) return json({ error: 'Sign in to continue.' }, 401);
        if (view === 'account') return json(await account(user));
        if (view !== 'admin' || !isAdmin(user)) return json({ error: 'Administrator access required.' }, 403);
        const { settings, r } = await current();
        const [rounds, orders, reports, purchases, revenue, settingsLog] = await Promise.all([
            Rounds.find().sort({ start: -1 }).limit(30).lean(),
            Payments.find().sort({ updated: -1 }).limit(150).lean(),
            Reports.find().sort({ at: -1 }).limit(150).lean(),
            Purchase.find().sort({ createdAt: -1 }).select('userId status amount createdAt kind paidVia').limit(100).lean(),
            Promise.all([
                Purchase.aggregate([
                    { $match: { status: 'PAID', paidVia: 'razorpay' } },
                    { $group: { _id: null, total: { $sum: '$amount' } } },
                ]),
                Payments.aggregate([
                    { $match: { status: 'captured', round: /^live-/ } },
                    { $group: { _id: null, total: { $sum: '$amount' } } },
                ]),
            ]),
            Configs.findById('settings').lean(),
        ]);
        return json({
            settings,
            current: r,
            rounds,
            orders,
            reports,
            purchases,
            revenue: revenue.map((g) => g[0]?.total ?? 0),
            settingsLog: settingsLog?.audit ?? [],
        });
    } catch (e) {
        return failure(e);
    }
}
export async function POST(req: Request) {
    const limited = rateLimit(req, 'spotlight-write', 24, 60000);
    if (limited) return limited;
    const user = await getUserIdFromRequest(req);
    if (!user) return json({ error: 'Sign in to continue.' }, 401);
    const result = body.safeParse(await req.json().catch(() => null));
    if (!result.success) return json({ error: 'Check the submitted values.' }, 400);
    const b = result.data;
    try {
        await connect();
        if (b.action === 'bid') {
            await place(user, b.round, b.position, b.amount, b.card);
            return json({ ok: true });
        }
        if (b.action === 'checkout') return json(await checkout(user, b.bid));
        if (b.action === 'verify') {
            await verify(user, b.bid, b.razorpay_order_id, b.razorpay_payment_id, b.razorpay_signature);
            return json({ ok: true });
        }
        if (b.action === 'report') {
            await report(user, b.ref, b.reason);
            return json({ ok: true });
        }
        if (!isAdmin(user)) return json({ error: 'Administrator access required.' }, 403);
        if (b.action === 'moderate') await moderate(user, b.ref, b.hidden);
        if (b.action === 'resolve')
            await Reports.updateOne(
                { _id: b.id },
                { $set: { resolved: true }, $push: { audit: { actor: user, at: Date.now(), action: 'Resolved' } } },
            );
        if (b.action === 'settings') {
            if (b.settings.window * 2 > b.settings.lead || b.settings.duration * 60 + b.settings.lead > 1440)
                throw new Rule('Allow two checkout windows and keep the full cycle within 24 hours.');
            await configure(user, b.settings);
        }
        return json({ ok: true });
    } catch (e) {
        return failure(e);
    }
}
