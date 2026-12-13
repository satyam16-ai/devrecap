import { describe, it, vi, beforeAll, afterAll, expect } from 'vitest';
import mongoose from 'mongoose';
import { isolatedDatabase } from './testdb';
import Purchase from '@/models/Purchase';
import User from '@/models/User';
import { Rounds, Payments } from '@/models/Spotlight';
import { defaultConfig } from '@/lib/cards/catalog';
import { fixtureStats } from './fixtures';
import { overview, payments, users, toCsv, cardStatus, spotStatus, startOfDay, dayKey } from '@/lib/admin/data';
import { recordUser } from '@/lib/users';
import { recordRefund } from '@/lib/payments/refunds';
import { hashPassword, checkPassword, isAdminPath, sessionToken, validSession, adminConfigured } from '@/lib/admin/access';

// What Razorpay reports for recent payments; tests fill it in
const razorpay: { items: { id: string; order_id?: string; status: string; method?: string; amount_refunded?: number }[] } = {
    items: [],
};
vi.mock('@/lib/payments/razorpay', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/payments/razorpay')>()),
    getRazorpay: () => ({ payments: { all: async () => ({ items: razorpay.items }) } }),
    razorpayKeys: () => ({ keyId: 'rzp_live_example', keySecret: 'secret' }),
}));
vi.mock('@/lib/spotlight/service', () => ({
    mode: () => 'live',
    current: async () => ({ r: { bids: [{ id: 'x' }, { id: 'y' }], close: Date.UTC(2026, 11, 13, 10, 30) } }),
    reconcileSpotlight: vi.fn(),
}));


const uri = isolatedDatabase();
beforeAll(async () => {
    await mongoose.connect(uri);
    await Promise.all([Purchase.init(), User.init(), Rounds.init(), Payments.init()]);
});
afterAll(async () => {
    if (mongoose.connection.name?.startsWith('devrecap_test_')) await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
});

const HOUR = 3_600_000;
// 13 Dec 2026, 3:00 PM in India
const NOW = Date.UTC(2026, 11, 13, 9, 30);
const card = (o: Record<string, unknown>) =>
    Purchase.create({
        userId: 'u1',
        kind: 'recap',
        amount: 1000,
        config: defaultConfig({ usernames: ['octocat'], year: 2026, platform: 'github' }),
        stats: [fixtureStats('octocat', 2026)],
        ...o,
    });

describe('admin helpers', () => {
    it('buckets days in India time', () => {
        // 11:00 PM on 12 Dec UTC is already 13 Dec in India
        const late = Date.UTC(2026, 11, 12, 23, 0);
        expect(dayKey(late)).toBe('2026-12-13');
        expect(dayKey(startOfDay(late))).toBe('2026-12-13');
        expect(startOfDay(late)).toBe(Date.UTC(2026, 11, 12, 18, 30));
    });
    it('maps payment states to one status', () => {
        const created = new Date(NOW - 10 * 60_000);
        expect(cardStatus({ status: 'PAID', amount: 1000, createdAt: created }, NOW)).toBe('paid');
        expect(cardStatus({ status: 'PAID', amount: 1000, refunded: 1000, createdAt: created }, NOW)).toBe('refunded');
        expect(cardStatus({ status: 'PAID', amount: 1000, refunded: 400, createdAt: created }, NOW)).toBe('paid');
        expect(cardStatus({ status: 'CREATED', amount: 1000, createdAt: created }, NOW)).toBe('pending');
        expect(cardStatus({ status: 'CREATED', amount: 1000, createdAt: new Date(NOW - 2 * HOUR) }, NOW)).toBe('failed');
        expect(cardStatus({ status: 'FAILED', amount: 1000, createdAt: created }, NOW)).toBe('failed');
        expect(spotStatus({ status: 'captured', amount: 3000, until: 0 }, NOW)).toBe('paid');
        expect(spotStatus({ status: 'ready', amount: 3000, until: NOW + 1 }, NOW)).toBe('pending');
        expect(spotStatus({ status: 'ready', amount: 3000, until: NOW - 1 }, NOW)).toBe('failed');
        expect(spotStatus({ status: 'review', amount: 3000, until: 0 }, NOW)).toBe('review');
        expect(spotStatus({ status: 'captured', amount: 3000, refunded: 3000, until: 0 }, NOW)).toBe('refunded');
    });
    it('exports CSV that spreadsheets read as text', () => {
        const csv = toCsv([
            {
                id: '1',
                type: 'card',
                at: NOW,
                user: 'u1',
                name: '=HYPERLINK("http://x")',
                email: 'a@b.c',
                item: 'Recap card',
                detail: 'GitHub 2026: @octocat, "quoted"',
                amount: 1000,
                refunded: 0,
                status: 'paid',
                via: 'razorpay',
            },
        ]);
        expect(csv.startsWith('﻿Date (IST),')).toBe(true);
        const row = csv.split('\r\n')[1];
        expect(row).toContain('2026-12-13 15:00,Card,Paid,10.00,0.00,a@b.c,');
        expect(row).toContain(`"'=HYPERLINK(""http://x"")"`);
        expect(row).toContain('"GitHub 2026: @octocat, ""quoted"""');
    });
});

describe('admin data', () => {
    it('records sign-ins once per account and counts visits', async () => {
        const account = { uid: 'u1', email: 'asha@example.com', name: 'Asha Verma', providers: ['google.com'], created: NOW - 400 * 24 * HOUR };
        await recordUser(account, new Date(NOW - 2 * HOUR));
        await recordUser({ ...account, name: 'Asha V' }, new Date(NOW - HOUR));
        await recordUser({ uid: 'u2', email: 'dev@example.com', providers: ['github.com'] }, new Date(NOW - 30 * 60_000));
        const u = await User.findById('u1').lean();
        expect(u).toMatchObject({ email: 'asha@example.com', name: 'Asha V', visits: 2, providers: ['google.com'] });
        expect(+u!.firstSeen).toBe(NOW - 2 * HOUR);
        expect(+u!.lastSeen).toBe(NOW - HOUR);
    });

    it('builds the overview, payments and users views', async () => {
        const paid = await card({
            status: 'PAID',
            paidAt: new Date(NOW - HOUR),
            createdAt: new Date(NOW - HOUR),
            razorpayOrderId: 'order_paid',
            razorpayPaymentId: 'pay_paid',
            downloads: 2,
            email: 'asha@example.com',
        });
        // Paid 3 days ago, then refunded in full
        await card({
            status: 'PAID',
            paidAt: new Date(NOW - 72 * HOUR),
            createdAt: new Date(NOW - 72 * HOUR),
            razorpayOrderId: 'order_refunded',
            razorpayPaymentId: 'pay_refunded',
        });
        await recordRefund('pay_refunded', 1000);
        await recordRefund('pay_refunded', 500); // a late, smaller webhook can't lower it
        // Still at checkout, and an abandoned one from yesterday
        await card({ status: 'CREATED', createdAt: new Date(NOW - 5 * 60_000), razorpayOrderId: 'order_open', userId: 'u2' });
        await card({ status: 'CREATED', createdAt: new Date(NOW - 24 * HOUR), razorpayOrderId: 'order_gone', userId: 'u2' });
        // Old-site credit: counts as sold, not as money
        await card({ status: 'PAID', paidVia: 'legacy-credit', paidAt: new Date(NOW - 2 * HOUR), createdAt: new Date(NOW - 2 * HOUR) });

        const roundStart = Date.UTC(2026, 11, 13, 8, 30);
        await Rounds.create({
            _id: 'live-' + roundStart,
            mode: 'live',
            open: roundStart - HOUR,
            close: roundStart,
            start: roundStart,
            end: roundStart + HOUR,
            bids: [
                { id: 'bid-1', user: 'u2', handle: 'devhandle', amount: 4500, at: roundStart - 600_000 },
                { id: 'bid-2', user: 'u2', handle: 'devhandle', amount: 3000, at: roundStart - 900_000 },
            ],
        });
        await Payments.create({
            _id: 'bid-1',
            round: 'live-' + roundStart,
            user: 'u2',
            amount: 4500,
            until: roundStart + 300_000,
            order: 'order_spot',
            capture: 'pay_spot',
            status: 'captured',
            updated: NOW - 30 * 60_000,
        });
        // A test-mode capture is never counted as revenue
        await Payments.create({ _id: 'bid-test', round: 'test-1', user: 'u2', amount: 9900, until: 0, status: 'captured', updated: NOW });

        const o = await overview(NOW);
        expect(o.live).toBe(true);
        expect(o.money.today).toEqual({ gross: 5500, refunded: 0, count: 2 });
        expect(o.money.week).toEqual({ gross: 6500, refunded: 1000, count: 3 });
        expect(o.money.all).toEqual({ gross: 6500, refunded: 1000, count: 3 });
        expect(o.daily).toHaveLength(30);
        expect(o.daily.at(-1)).toEqual({ day: '2026-12-13', cards: 1000, spotlight: 4500 });
        expect(o.daily.at(-4)).toEqual({ day: '2026-12-10', cards: 0, spotlight: 0 });
        expect(o.users).toEqual({ total: 2, today: 2, week: 2, paying: 2 });
        expect(o.cards).toEqual({ sold: 3, downloads: 2, pending: 1 });
        expect(o.spotlight).toMatchObject({ bids: 2, subscribers: 0, mode: 'live' });
        expect(o.checks.find((c) => c.label === 'Razorpay')).toMatchObject({ ok: true });
        expect(JSON.stringify(o.checks)).not.toContain('secret');

        const everything = await payments({}, NOW);
        expect(everything.rows.map((r) => r.status)).toEqual(['paid', 'pending', 'paid', 'paid', 'paid', 'failed', 'refunded']);
        const spot = everything.rows.find((r) => r.type === 'spotlight' && r.id === 'bid-1')!;
        expect(spot).toMatchObject({ item: 'Spotlight placement', amount: 4500, email: 'dev@example.com' });
        expect(spot.detail).toContain('@devhandle');
        expect(everything.rows.find((r) => r.id === String(paid._id))).toMatchObject({
            name: 'Asha V',
            detail: 'GitHub 2026: @octocat',
            downloads: 2,
        });

        expect((await payments({ type: 'card', status: 'refunded' }, NOW)).rows.map((r) => r.order)).toEqual(['order_refunded']);
        expect((await payments({ status: 'pending' }, NOW)).rows.map((r) => r.order)).toEqual(['order_open']);
        expect((await payments({ type: 'card', status: 'failed' }, NOW)).rows.map((r) => r.order)).toEqual(['order_gone']);
        expect((await payments({ type: 'spotlight', status: 'paid' }, NOW)).rows.map((r) => r.id)).toEqual(['bid-test', 'bid-1']);
        expect((await payments({ q: 'ASHA@example' }, NOW)).rows.every((r) => r.user === 'u1')).toBe(true);
        expect((await payments({ q: '@devhandle' }, NOW)).rows.map((r) => r.id)).toEqual(['bid-1']);
        expect((await payments({ q: 'pay_paid' }, NOW)).rows.map((r) => r.id)).toEqual([String(paid._id)]);
        expect((await payments({ q: '.*' }, NOW)).rows).toEqual([]); // search text is never a pattern

        // Paging returns every row exactly once
        const first = await payments({ limit: 4 }, NOW);
        const second = await payments({ limit: 4, before: first.next! }, NOW);
        expect(first.next).not.toBeNull();
        expect([...first.rows, ...second.rows].map((r) => r.type + r.id)).toEqual(everything.rows.map((r) => r.type + r.id));

        const people = await users({});
        expect(people.rows.map((u) => u.id)).toEqual(['u2', 'u1']);
        expect(people.rows.find((u) => u.id === 'u1')).toMatchObject({ cards: 3, bids: 0, spent: 1000, visits: 2 });
        expect(people.rows.find((u) => u.id === 'u2')).toMatchObject({ cards: 0, bids: 2, spent: 4500 });
        expect((await users({ q: 'asha' })).rows.map((u) => u.id)).toEqual(['u1']);
        expect((await users({ paying: true })).rows).toHaveLength(2);
    });

    it('fills in Razorpay details and repairs missed payments and refunds', async () => {
        // step past the 30 second Razorpay cache filled by the previous test
        const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 60_000);
        razorpay.items = [
            { id: 'pay_late', order_id: 'order_open', status: 'captured', method: 'upi' },
            { id: 'pay_paid', order_id: 'order_paid', status: 'refunded', method: 'card', amount_refunded: 1000 },
        ];
        const rows = (await payments({ type: 'card' }, NOW)).rows;
        expect(rows.find((r) => r.order === 'order_open')).toMatchObject({ status: 'paid', payment: 'pay_late', method: 'upi' });
        expect(rows.find((r) => r.order === 'order_paid')).toMatchObject({ status: 'refunded', refunded: 1000, method: 'card' });
        expect(await Purchase.findOne({ razorpayOrderId: 'order_open' }).lean()).toMatchObject({ status: 'PAID', razorpayPaymentId: 'pay_late' });
        expect(await Purchase.findOne({ razorpayOrderId: 'order_paid' }).lean()).toMatchObject({ refunded: 1000 });
        razorpay.items = [];
        clock.mockRestore();
    });
});

describe('admin access', () => {
    it('needs the secret address, the password and a signed unlock tied to the account', async () => {
        vi.stubEnv('ADMIN_PATH', '');
        vi.stubEnv('ADMIN_PASSWORD_HASH', '');
        vi.stubEnv('ADMIN_SESSION_SECRET', '');
        expect(adminConfigured()).toBe(false);
        expect(isAdminPath('')).toBe(false); // nothing is served until it is set up

        vi.stubEnv('ADMIN_PATH', 'k3v9q2m7x4p8w1z6r5t0');
        vi.stubEnv('ADMIN_PASSWORD_HASH', hashPassword('correct horse 42'));
        vi.stubEnv('ADMIN_SESSION_SECRET', 'a'.repeat(64));
        expect(adminConfigured()).toBe(true);
        expect(isAdminPath('k3v9q2m7x4p8w1z6r5t0')).toBe(true);
        expect(isAdminPath('admin')).toBe(false);
        expect(isAdminPath('k3v9q2m7x4p8w1z6r5t')).toBe(false);

        expect(checkPassword('correct horse 42')).toBe(true);
        expect(checkPassword('correct horse 43')).toBe(false);
        expect(checkPassword('')).toBe(false);

        const token = sessionToken('owner', NOW);
        expect(validSession(token, 'owner', NOW + 1000)).toBe(true);
        expect(validSession(token, 'someone-else', NOW + 1000)).toBe(false);
        expect(validSession(token, 'owner', NOW + 13 * HOUR)).toBe(false); // expires after 12 hours
        const [exp, sig] = token.split('.');
        expect(validSession(Number(exp) + 99999 + '.' + sig, 'owner', NOW)).toBe(false); // can't extend it
        expect(validSession(undefined, 'owner', NOW)).toBe(false);
        // A new password signs every browser out
        vi.stubEnv('ADMIN_PASSWORD_HASH', hashPassword('new password 7'));
        expect(validSession(token, 'owner', NOW + 1000)).toBe(false);
        vi.unstubAllEnvs();
    });
});
