import { describe, it, vi, beforeAll, afterAll, expect } from 'vitest';
import mongoose from 'mongoose';
import { isolatedDatabase } from './testdb';
import Purchase from '@/models/Purchase';
import { defaultConfig } from '@/lib/cards/catalog';
import { fixtureStats } from './fixtures';
import { Rounds, Payments } from '@/models/Spotlight';
import { schedule, invite, award, accept, ranked } from '@/lib/spotlight/engine';
import { defaults, type Round } from '@/lib/spotlight/types';
import {
    change,
    confirmPayment,
    mode,
    configure,
    current,
    place,
    account,
    publicBoard,
    checkout,
    featured,
    moderate,
    settle,
} from '@/lib/spotlight/service';
const { fetchPayment, createOrder } = vi.hoisted(() => ({ fetchPayment: vi.fn(), createOrder: vi.fn() }));
vi.mock('@/lib/payments/razorpay', () => ({
    getRazorpay: () => ({
        orders: { create: createOrder, fetchPayments: async () => ({ items: [] }) },
        payments: { fetch: fetchPayment },
    }),
    razorpayKeys: () => ({ keyId: 'rzp_test_test' }),
}));
const uri = isolatedDatabase();
beforeAll(async () => {
    vi.stubEnv('SPOTLIGHT_MODE', 'test');
    vi.stubEnv('SPOTLIGHT_JOB_SECRET', 'test');
    vi.stubEnv('RAZORPAY_WEBHOOK_SECRET', 'test');
    await mongoose.connect(uri);
    await Rounds.init();
    await Payments.init();
});
afterAll(async () => {
    if (mongoose.connection.name?.startsWith('devrecap_test_')) await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
    vi.unstubAllEnvs();
});
const entry = (user: string, position = 1, amount = 9900) => ({
    user,
    card: 'a',
    position,
    amount,
    handle: user,
    platform: 'github',
    consent: true as const,
});
const day = () => schedule(Date.UTC(2023, 11, 12, 7), defaults, 'test');
describe('Spotlight', () => {
    it('gates live mode and restricts changes', async () => {
        expect(mode()).toBe('test');
        vi.stubEnv('SPOTLIGHT_MODE', 'live');
        expect(mode()).toBe('off');
        vi.stubEnv('SPOTLIGHT_MODE', 'test');
        await expect(configure('visitor', defaults)).rejects.toThrow();
    });
    it('validates positions, amount, deadline, and fallback eligibility', () => {
        const r = day();
        expect(r.end - r.start).toBe(86400000);
        expect(r.slots).toHaveLength(20);
        for (const amount of [NaN, 0, 100.5, 9800]) expect(() => accept(r, entry('a', 1, amount), r.open)).toThrow();
        const first = accept(r, entry('a'), r.open);
        expect(() => accept(r, entry('a', 1, 10900), r.open)).toThrow();
        expect(() => accept(r, entry('a', 20), r.open)).toThrow();
        const second = accept(r, entry('b', 1, 10900), r.open);
        expect(() => accept(r, entry('c', 1, 13000), r.close)).toThrow();
        expect(r.notifications[0].user).toBe('a');
        invite(r, r.close);
        expect(award(r, second.id, 'late', r.close + r.window)).toBe(false);
        invite(r, r.close + r.window);
        expect(award(r, first.id, 'onTime', r.close + r.window + 10)).toBe(true);
        expect(award(r, first.id, 'twice', r.close + r.window + 11)).toBe(false);
    });
    it('serializes competing equal bids and simultaneous cross-position bids', async () => {
        const r = day();
        await Rounds.create(r);
        const add = (u: string, pos = 1) => change(r._id, (d) => ({ value: accept(d, entry(u, pos), d.open), save: true }));
        const results = await Promise.allSettled(Array.from({ length: 10 }, (_, i) => add(String(i))));
        expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
        const cross = await Promise.allSettled([add('same', 3), add('same', 20)]);
        expect(cross.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
        const state = await Rounds.findById(r._id).lean<Round>();
        expect(state?.bids).toHaveLength(2);
        expect(ranked(state!, state!.slots[0])).toHaveLength(1);
    });
    it('requires captured INR and matching order and amount, and activates once on retries', async () => {
        const now = Date.now();
        const r = day();
        r._id = 'test-proof';
        r.open = now - 60000;
        r.close = now - 2000;
        r.start = now + 3600000;
        const b = accept(r, entry('winner'), r.open);
        invite(r, now);
        await Rounds.create(r);
        const p = await Payments.create({
            _id: b.id,
            order: 'order_1',
            round: r._id,
            status: 'ready',
            amount: 9900,
            user: 'winner',
            until: r.slots[0].offers[0].until,
            updated: now,
        });
        const good = { status: 'captured', id: 'pay_1', order_id: 'order_1', currency: 'INR', amount: 9900 };
        for (const patch of [{ currency: 'USD' }, { status: 'authorized' }, { order_id: 'other' }, { amount: 900 }]) {
            fetchPayment.mockResolvedValueOnce({ ...good, ...patch });
            expect(await confirmPayment(p, 'pay_1')).toBe(false);
        }
        fetchPayment.mockResolvedValue(good);
        await Promise.all([confirmPayment(p, 'pay_1'), confirmPayment(p, 'pay_1')]);
        const row = await Rounds.findById(r._id).lean<Round>();
        expect(row?.slots[0].award?.payment).toBe('pay_1');
        expect(row?.notifications).toHaveLength(2);
        expect((await Payments.findById(b.id))?.status).toBe('captured');
    });
});
it('runs a daily round from purchase ownership to checkout, publishing and removal', async () => {
    const now = Date.now();
    const { r } = await current();
    await Rounds.updateOne(
        { _id: r._id },
        { $set: { open: now - 20000, close: now + 60000, start: now + 3600000, end: now + 90000000 } },
    );
    const config = defaultConfig({ usernames: ['octocat'], year: 2025, platform: 'github' });
    const p = await Purchase.create({
        userId: 'member',
        kind: 'recap',
        status: 'PAID',
        amount: 2900,
        config,
        stats: [fixtureStats('octocat')],
    });
    await expect(place('someone', r._id, 20, 1900, String(p._id))).rejects.toThrow();
    const bid = await place('member', r._id, 20, 1900, String(p._id));
    expect((await account('member')).items[0].state).toBe('Leading');
    expect((await publicBoard(true)).positions[19].minimum).toBe(2400);
    expect(createOrder).not.toHaveBeenCalled();
    await Rounds.updateOne({ _id: r._id }, { $set: { close: now - 1 } });
    await Promise.all([settle(), settle()]);
    expect((await account('member')).items[0].state).toBe('Awaiting payment');
    await expect(checkout('other', bid.id)).rejects.toThrow();
    createOrder.mockResolvedValue({ id: 'order_2' });
    await checkout('member', bid.id);
    await checkout('member', bid.id);
    expect(createOrder).toHaveBeenCalledTimes(1);
    const pay = await Payments.findById(bid.id).lean();
    fetchPayment.mockResolvedValue({ id: 'pay_2', status: 'captured', order_id: 'order_2', amount: 1900, currency: 'INR' });
    expect(await confirmPayment(pay!, 'pay_2')).toBe(true);
    expect((await publicBoard(true)).positions[19].card).toBeUndefined();
    const ref = r._id + '_20';
    await Rounds.updateOne({ _id: r._id }, { $set: { start: now - 1 } });
    expect((await publicBoard(true)).positions[19].card?.handle).toBe('octocat');
    expect(await featured(ref)).toBeTruthy();
    vi.stubEnv('SPOTLIGHT_ADMIN_UIDS', 'operator');
    await moderate('operator', ref, true);
    expect(await featured(ref)).toBeNull();
    expect((await Rounds.findById(r._id))?.audit).toHaveLength(1);
});
