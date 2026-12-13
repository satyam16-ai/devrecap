/**
 * Integration tests for "no download before payment".
 * Runs the real route handlers against a real MongoDB (TEST_MONGODB_URI),
 * with auth, GitHub and Razorpay replaced by local fakes.
 */
import crypto from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import mongoose from 'mongoose';
import sharp from 'sharp';
import { fixtureStats } from './fixtures';
import { LAUNCH_PAISE } from '@/lib/pricing';

import { isolatedDatabase } from './testdb'
const MONGO = isolatedDatabase();
process.env.MONGODB_URI = MONGO;
process.env.RAZORPAY_KEY_ID = 'rzp_test_fakekey';
process.env.RAZORPAY_KEY_SECRET = 'fake_secret_for_tests';
process.env.RAZORPAY_WEBHOOK_SECRET = 'fake_webhook_secret';

// Auth: the test chooses the user with a header (stands in for a verified Firebase token)
vi.mock('@/lib/verifyFirebaseToken', () => ({
    getUserIdFromRequest: async (req: Request) => req.headers.get('x-test-user'),
}));

// Stats: deterministic fixtures instead of GitHub
vi.mock('@/lib/stats', async () => {
    const types = await vi.importActual<typeof import('@/lib/stats/types')>('@/lib/stats/types');
    return {
        ...types,
        getStats: async (_p: string, u: string, year: number) => {
            if (u === 'ghost') throw new types.StatsError('No GitHub user called @ghost.', 404);
            return fixtureStats(u, year);
        },
    };
});

// Razorpay: an in-memory fake that remembers orders
const paidOrders = new Set<string>();
let orderSeq = 0;
vi.mock('@/lib/payments/razorpay', async () => {
    const actual = await vi.importActual<typeof import('@/lib/payments/razorpay')>('@/lib/payments/razorpay');
    const fake = {
        orders: {
            create: async (o: { amount: number; currency: string }) => ({ id: `order_fake_${++orderSeq}`, amount: o.amount, currency: o.currency }),
            fetch: async (id: string) => {
                if (!id.startsWith('order_fake_')) throw Object.assign(new Error('missing'), { statusCode: 400 });
                return { id, status: paidOrders.has(id) ? 'paid' : 'created' };
            },
            fetchPayments: async () => ({ items: [{ id: 'pay_fake_reconciled', status: 'captured' }] }),
        },
    };
    return { ...actual, getRazorpay: () => fake };
});

const { POST: createPurchase, GET: listPurchases } = await import('@/app/api/purchases/route');
const { POST: verifyPurchase } = await import('@/app/api/purchases/verify/route');
const { GET: download } = await import('@/app/api/purchases/[id]/download/route');
const { POST: webhook } = await import('@/app/api/razorpay/webhook/route');
const { POST: preview } = await import('@/app/api/cards/preview/route');
const { POST: uploadRoute } = await import('@/app/api/uploads/route');
const { defaultConfig } = await import('@/lib/cards/catalog');
const { renderCard } = await import('@/lib/cards/render');
const { takeLegacyCredit } = await import('@/lib/payments/purchases');
const Transaction = (await import('@/models/Transaction')).default;
const Purchase = (await import('@/models/Purchase')).default;

const config = defaultConfig({ usernames: ['octocat'], platform: 'github', year: 2025, palette: 'sunset' });

function req(url: string, init: { method?: string; user?: string; body?: unknown; headers?: Record<string, string>; raw?: BodyInit } = {}) {
    const headers: Record<string, string> = { ...(init.headers ?? {}) };
    if (init.user) headers['x-test-user'] = init.user;
    if (init.body !== undefined) headers['content-type'] = 'application/json';
    return new NextRequest(`http://localhost${url}`, {
        method: init.method ?? 'GET',
        headers,
        body: init.raw ?? (init.body !== undefined ? JSON.stringify(init.body) : undefined),
    });
}
const dl = (id: string, user?: string, size?: string) =>
    download(req(`/api/purchases/${id}/download${size ? `?size=${size}` : ''}`, { user }), { params: Promise.resolve({ id }) } as never);
const sign = (data: string, key: string) => crypto.createHmac('sha256', key).update(data).digest('hex');

beforeAll(async () => {
    await mongoose.connect(MONGO);
    await mongoose.connection.dropDatabase();
});
afterAll(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
});

describe('purchase flow', () => {
    let purchaseId = '';
    let orderId = '';

    it('requires sign-in to buy', async () => {
        const res = await createPurchase(req('/api/purchases', { method: 'POST', body: { config } }));
        expect(res.status).toBe(401);
    });

    it('rejects tampered configs and unknown users', async () => {
        const bad = await createPurchase(req('/api/purchases', { method: 'POST', user: 'alice', body: { config: { ...config, palette: 'nope' } } }));
        expect(bad.status).toBe(400);
        const ghost = await createPurchase(req('/api/purchases', { method: 'POST', user: 'alice', body: { config: { ...config, usernames: ['ghost'] } } }));
        expect(ghost.status).toBe(404);
    });

    it('creates an order at the current price with a frozen snapshot', async () => {
        const res = await createPurchase(req('/api/purchases', { method: 'POST', user: 'alice', body: { config } }));
        expect(res.status).toBe(200);
        const data = await res.json();
        expect(data.status).toBe('CREATED');
        expect(data.order.amount).toBe(LAUNCH_PAISE);
        expect(data.keyId).toBe('rzp_test_fakekey');
        purchaseId = data.purchaseId;
        orderId = data.order.id;
        const doc = await Purchase.findById(purchaseId).lean();
        expect(doc?.stats?.[0]?.username).toBe('octocat');
        expect(doc?.config.palette).toBe('sunset');
    });

    it('reuses the open order for the same card instead of creating duplicates', async () => {
        const res = await createPurchase(req('/api/purchases', { method: 'POST', user: 'alice', body: { config } }));
        const data = await res.json();
        expect(data.purchaseId).toBe(purchaseId);
        expect(data.order.id).toBe(orderId);
    });

    it('refuses the download before payment', async () => {
        expect((await dl(purchaseId)).status).toBe(401); // signed out
        expect((await dl(purchaseId, 'mallory')).status).toBe(404); // someone else
        expect((await dl(purchaseId, 'alice')).status).toBe(402); // owner, unpaid
        expect((await dl(purchaseId, 'alice', 'thumb')).status).toBe(402);
        expect((await dl('not-an-id', 'alice')).status).toBe(404);
    });

    it('rejects forged or mismatched payment signatures', async () => {
        const forged = await verifyPurchase(
            req('/api/purchases/verify', {
                method: 'POST',
                user: 'alice',
                body: { purchaseId, razorpay_order_id: orderId, razorpay_payment_id: 'pay_1', razorpay_signature: sign(`${orderId}|pay_1`, 'guessed') },
            }),
        );
        expect(forged.status).toBe(400);

        const wrongOrder = await verifyPurchase(
            req('/api/purchases/verify', {
                method: 'POST',
                user: 'alice',
                body: { purchaseId, razorpay_order_id: 'order_other', razorpay_payment_id: 'pay_1', razorpay_signature: sign('order_other|pay_1', 'fake_secret_for_tests') },
            }),
        );
        expect(wrongOrder.status).toBe(400);

        const otherUser = await verifyPurchase(
            req('/api/purchases/verify', {
                method: 'POST',
                user: 'mallory',
                body: { purchaseId, razorpay_order_id: orderId, razorpay_payment_id: 'pay_1', razorpay_signature: sign(`${orderId}|pay_1`, 'fake_secret_for_tests') },
            }),
        );
        expect(otherUser.status).toBe(404);
        expect((await dl(purchaseId, 'alice')).status).toBe(402);
    });

    it('unlocks the clean HD card after a valid payment, for the owner only', async () => {
        const ok = await verifyPurchase(
            req('/api/purchases/verify', {
                method: 'POST',
                user: 'alice',
                body: { purchaseId, razorpay_order_id: orderId, razorpay_payment_id: 'pay_real_1', razorpay_signature: sign(`${orderId}|pay_real_1`, 'fake_secret_for_tests') },
            }),
        );
        expect(ok.status).toBe(200);
        expect((await ok.json()).status).toBe('PAID');

        expect((await dl(purchaseId, 'mallory')).status).toBe(404);

        const res = await dl(purchaseId, 'alice');
        expect(res.status).toBe(200);
        expect(res.headers.get('content-type')).toBe('image/png');
        expect(res.headers.get('cache-control')).toContain('no-store');
        expect(res.headers.get('content-disposition')).toContain('devrecap-octocat-2025-card.png');
        const png = Buffer.from(await res.arrayBuffer());
        const meta = await sharp(png).metadata();
        expect([meta.width, meta.height]).toEqual([1080, 1350]);

        // Same pixels as a clean render, different from the watermarked one
        const inputs = { stats: [fixtureStats('octocat', 2025)], bgImage: null };
        const raw = (b: Buffer) => sharp(b).removeAlpha().raw().toBuffer();
        const [got, clean, marked] = await Promise.all([raw(png), renderCard(config, inputs, false).then(raw), renderCard(config, inputs, true).then(raw)]);
        expect(got.equals(clean)).toBe(true);
        expect(got.equals(marked)).toBe(false);

        const doc = await Purchase.findById(purchaseId).lean();
        expect(doc?.status).toBe('PAID');
        expect(doc?.razorpayPaymentId).toBe('pay_real_1');
        expect(doc?.downloads).toBe(1);
        expect(doc?.deliveredAt).toBeTruthy();
    });

    it('lists only the signed-in user\'s cards', async () => {
        const mine = await (await listPurchases(req('/api/purchases', { user: 'alice' }))).json();
        expect(mine.purchases.map((p: { id: string }) => p.id)).toContain(purchaseId);
        expect(JSON.stringify(mine)).not.toContain('"days"'); // no stats blobs in the list
        const theirs = await (await listPurchases(req('/api/purchases', { user: 'mallory' }))).json();
        expect(theirs.purchases).toHaveLength(0);
    });
});

describe('safety nets', () => {
    it('webhook rejects bad signatures and marks real orders paid', async () => {
        const data = await (await createPurchase(req('/api/purchases', { method: 'POST', user: 'bob', body: { config: { ...config, palette: 'glacier' } } }))).json();
        const body = JSON.stringify({ event: 'payment.captured', payload: { payment: { entity: { id: 'pay_wh_1', order_id: data.order.id, status: 'captured' } } } });

        const bad = await webhook(req('/api/razorpay/webhook', { method: 'POST', raw: body, headers: { 'x-razorpay-signature': sign(body, 'wrong') } }));
        expect(bad.status).toBe(400);
        expect((await dl(data.purchaseId, 'bob')).status).toBe(402);

        const good = await webhook(req('/api/razorpay/webhook', { method: 'POST', raw: body, headers: { 'x-razorpay-signature': sign(body, 'fake_webhook_secret') } }));
        expect(good.status).toBe(200);
        expect((await dl(data.purchaseId, 'bob')).status).toBe(200);
    });

    it('reconciles with Razorpay when the tab closed before verification', async () => {
        const data = await (await createPurchase(req('/api/purchases', { method: 'POST', user: 'carol', body: { config: { ...config, palette: 'moss' } } }))).json();
        expect((await dl(data.purchaseId, 'carol')).status).toBe(402);
        paidOrders.add(data.order.id); // money moved at Razorpay, our handler never ran
        expect((await dl(data.purchaseId, 'carol')).status).toBe(200);
        const doc = await Purchase.findById(data.purchaseId).lean();
        expect(doc?.razorpayPaymentId).toBe('pay_fake_reconciled');
    });

    it('honours one legacy credit exactly once, even under concurrency', async () => {
        await Transaction.create({ userId: 'dave', provider: 'github', githubUsername: 'octocat', year: 2025, amount: 10, razorpayOrderId: 'order_legacy_1', status: 'PAID' });
        const first = await (await createPurchase(req('/api/purchases', { method: 'POST', user: 'dave', body: { config } }))).json();
        expect(first.status).toBe('PAID');
        expect(first.paidVia).toBe('legacy-credit');
        expect((await dl(first.purchaseId, 'dave')).status).toBe(200);
        const second = await (await createPurchase(req('/api/purchases', { method: 'POST', user: 'dave', body: { config: { ...config, palette: 'dusk' } } }))).json();
        expect(second.status).toBe('CREATED');

        await Transaction.create({ userId: 'erin', provider: 'github', githubUsername: 'octocat', year: 2025, amount: 10, razorpayOrderId: 'order_legacy_2', status: 'PAID' });
        const results = await Promise.all(Array.from({ length: 10 }, () => takeLegacyCredit('erin')));
        expect(results.filter(Boolean)).toHaveLength(1);
    });
});

describe('previews and uploads', () => {
    it('previews are always watermarked, small and uncached', async () => {
        const res = await preview(req('/api/cards/preview', { method: 'POST', body: { config } }));
        expect(res.status).toBe(200);
        expect(res.headers.get('content-type')).toBe('image/webp');
        expect(res.headers.get('cache-control')).toBe('private, no-store');
        const meta = await sharp(Buffer.from(await res.arrayBuffer())).metadata();
        expect(meta.width).toBe(720);

        // there is no client switch to turn the watermark off
        const sneaky = await preview(req('/api/cards/preview', { method: 'POST', body: { config, watermark: false, size: 'full' } }));
        const sneakyMeta = await sharp(Buffer.from(await sneaky.arrayBuffer())).metadata();
        expect(sneakyMeta.width).toBe(720);

        const bad = await preview(req('/api/cards/preview', { method: 'POST', body: { config: { ...config, template: 'versus' } } }));
        expect(bad.status).toBe(400);
    });

    it('validates uploads and uses them in previews', async () => {
        const form = (blob: Blob, name: string) => {
            const f = new FormData();
            f.set('file', new File([blob], name, { type: blob.type }));
            return f;
        };
        const text = await uploadRoute(req('/api/uploads', { method: 'POST', raw: form(new Blob(['hello'], { type: 'text/plain' }), 'a.txt') }));
        expect(text.status).toBe(415);

        const fake = await uploadRoute(req('/api/uploads', { method: 'POST', raw: form(new Blob(['not really a png'], { type: 'image/png' }), 'a.png') }));
        expect(fake.status).toBe(422);

        const png = await sharp({ create: { width: 800, height: 600, channels: 3, background: '#335577' } }).png().toBuffer();
        const ok = await uploadRoute(req('/api/uploads', { method: 'POST', raw: form(new Blob([new Uint8Array(png)], { type: 'image/png' }), 'bg.png') }));
        expect(ok.status).toBe(200);
        const { id } = await ok.json();
        expect(id).toMatch(/^[0-9a-f-]{36}$/);

        const withPhoto = await preview(req('/api/cards/preview', { method: 'POST', body: { config: { ...config, uploadId: id } } }));
        expect(withPhoto.status).toBe(200);
    });
});
it('rejects an expired upload in both the studio and checkout',async()=>{
const expired={...config,uploadId:crypto.randomUUID()}
const a=await preview(req('/api/cards/preview',{method:'POST',body:{config:expired}}))
const b=await createPurchase(req('/api/purchases',{method:'POST',user:'buyer',body:{config:expired}}))
expect([a.status,b.status]).toEqual([410,410])
})
