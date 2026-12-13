import { NextResponse, after } from 'next/server';
import { z } from 'zod';
import connect from '@/lib/mongodb';
import { unlocked } from '@/lib/admin/session';
import { rateLimit } from '@/lib/ratelimit';
import { getUserFromRequest, getUserIdFromRequest } from '@/lib/verifyFirebaseToken';
import {
    account,
    advance,
    checkout,
    configure,
    dispatch,
    featured,
    spotPurchase,
    isAdmin,
    markPrizeSent,
    moderate,
    place,
    prizes,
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

// A bid on the board: round id, then the bid id
const ref = z.string().regex(/^(test|live)-\d{13}_[0-9a-f-]{36}$/);
const round = z.string().regex(/^(test|live)-\d{13}$/);
const body = z.discriminatedUnion('action', [
    z.object({
        action: z.literal('bid'),
        card: z.string(),
        round: z.string(),
        amount: z.number().int(),
        consent: z.literal(true),
        showEmail: z.boolean().optional(), // show my email on my public profile
        emailMe: z.boolean().optional(), // email me about this bid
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
    z.object({ action: z.literal('prize-sent'), round }),
    z.object({
        action: z.literal('settings'),
        settings: z.object({
            period: z.union([z.literal(5), z.literal(10), z.literal(15), z.literal(20), z.literal(30), z.literal(60)]),
            window: z.number().int().min(1).max(30),
            spots: z.number().int().min(1).max(20),
            minimum: z.number().int().min(100).max(10000000).multipleOf(100),
            step: z.number().int().min(100).max(1000000).multipleOf(100),
            paused: z.boolean(),
            alertGap: z.number().int().min(1).max(24),
            prize: z.object({
                title: z.string().trim().max(80),
                minimum: z.number().int().min(0).max(10000000).multipleOf(100),
            }),
        }),
    }),
]);
const cache = new TTLCache<Buffer>(100, 600000);
const photos = new TTLCache<Buffer>(200, 600000);
const json = (data: unknown, status = 200) => NextResponse.json(data, { status, headers: { 'Cache-Control': 'private, no-store' } });
function failure(e: unknown) {
    if (e instanceof Rule) return json({ error: e.message }, 409);
    console.error('Spotlight request failed', e instanceof Error ? e.message : 'unknown');
    return json({ error: 'Spotlight is temporarily unavailable.' }, 503);
}
// Alerts go out after the response, so the person who acted is not kept waiting
const sendAlerts = () =>
    after(() =>
        dispatch().catch((e) => console.error('[spotlight] dispatch failed', e instanceof Error ? e.message : 'unknown')),
    );

export async function GET(req: Request) {
    const limited = rateLimit(req, 'spotlight', 100, 60000);
    if (limited) return limited;
    const q = new URL(req.url).searchParams;
    try {
        const view = q.get('view');
        if (!view && !process.env.MONGODB_URI) return json(await publicBoard(false));
        // The board, featured card images and profile photos are public; every other view needs sign-in
        const open = !view || view === 'card' || view === 'photo';
        const user = open ? null : await getUserIdFromRequest(req);
        if (!open && !user) return json({ error: 'Sign in to continue.' }, 401);
        if (view === 'admin' && (!user || !isAdmin(user) || !(await unlocked(user))))
            return json({ error: 'Administrator access required.' }, 403);
        await connect();
        if (!view) {
            // Ask winners to pay as soon as a round closes, even between job runs
            if (await advance().catch(() => false)) sendAlerts();
            return json(await publicBoard(true));
        }
        if (view === 'photo') {
            // A small copy of the profile photo frozen into the card a bidder used
            const id = ref.safeParse(q.get('id'));
            const p = id.success ? await spotPurchase(id.data) : null;
            const src = p?.stats[0]?.avatarUrl ?? '';
            const m = src.match(/^data:image\/(?:png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/);
            if (!p || !m) return json({ error: 'Photo unavailable.' }, 404);
            const data = await photos.getOrLoad(String(p._id), () =>
                sharp(Buffer.from(m[1], 'base64')).resize(96, 96, { fit: 'cover' }).webp({ quality: 80 }).toBuffer(),
            );
            return new Response(new Uint8Array(data), {
                headers: { 'Content-Type': 'image/webp', 'Cache-Control': 'public, max-age=600' },
            });
        }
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
        const [rounds, orders, reports, purchases, revenue, settingsLog, owed] = await Promise.all([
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
            prizes(),
        ]);
        return json({
            settings,
            current: r,
            rounds,
            orders,
            reports,
            purchases,
            prizes: owed,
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
    const signedIn = await getUserFromRequest(req);
    const user = signedIn?.uid;
    if (!user) return json({ error: 'Sign in to continue.' }, 401);
    const result = body.safeParse(await req.json().catch(() => null));
    if (!result.success) return json({ error: 'Check the submitted values.' }, 400);
    const b = result.data;
    try {
        await connect();
        if (b.action === 'bid') {
            if ((b.showEmail || b.emailMe) && !signedIn?.email) throw new Rule('Your sign-in has no email address. Untick the email options.');
            await place(user, b.round, b.amount, b.card, {
                email: b.showEmail ? signedIn?.email : undefined,
                contact: b.emailMe ? signedIn?.email : undefined,
            });
            sendAlerts();
            return json({ ok: true });
        }
        if (b.action === 'checkout') return json(await checkout(user, b.bid, signedIn?.email));
        if (b.action === 'verify') {
            await verify(user, b.bid, b.razorpay_order_id, b.razorpay_payment_id, b.razorpay_signature);
            sendAlerts();
            return json({ ok: true });
        }
        if (b.action === 'report') {
            await report(user, b.ref, b.reason);
            return json({ ok: true });
        }
        if (!isAdmin(user) || !(await unlocked(user))) return json({ error: 'Administrator access required.' }, 403);
        if (b.action === 'moderate') await moderate(user, b.ref, b.hidden);
        if (b.action === 'prize-sent') await markPrizeSent(user, b.round);
        if (b.action === 'resolve')
            await Reports.updateOne(
                { _id: b.id },
                { $set: { resolved: true }, $push: { audit: { actor: user, at: Date.now(), action: 'Resolved' } } },
            );
        if (b.action === 'settings') {
            const s = b.settings;
            if (s.window * 2 > s.period) throw new Rule('The payment window can be at most half the round length.');
            if (s.prize.title && s.prize.minimum < s.minimum)
                throw new Rule('Set the prize minimum bid above what the prize costs you, and at least the lowest bid.');
            await configure(user, s.prize.title ? s : { ...s, prize: { title: '', minimum: 0 } });
        }
        return json({ ok: true });
    } catch (e) {
        return failure(e);
    }
}
