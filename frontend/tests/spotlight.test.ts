import { describe, it, vi, beforeAll, afterAll, expect } from 'vitest';
import mongoose from 'mongoose';
import { isolatedDatabase } from './testdb';
import Purchase from '@/models/Purchase';
import { defaultConfig } from '@/lib/cards/catalog';
import { fixtureStats } from './fixtures';
import { Rounds, Payments } from '@/models/Spotlight';
import { schedule, invite, award, accept, ranked, cutoff, prizeWinner, announce } from '@/lib/spotlight/engine';
import { defaults, MIN, type Round } from '@/lib/spotlight/types';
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
    prizes,
    markPrizeSent,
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
const entry = (user: string, amount = 3000) => ({
    user,
    card: 'a',
    amount,
    handle: user,
    platform: 'github',
    consent: true as const,
});
// 12:35 IST on 13 Dec 2026: inside the 12:00 to 1:00 PM round
const at = Date.UTC(2026, 11, 13, 7, 5);
const round = (cfg = defaults) => schedule(at, cfg, 'test', 330);

describe('Spotlight rounds', () => {
    it('gates live mode and restricts changes', async () => {
        expect(mode()).toBe('test');
        vi.stubEnv('SPOTLIGHT_MODE', 'live');
        expect(mode()).toBe('off');
        vi.stubEnv('SPOTLIGHT_MODE', 'test');
        await expect(configure('visitor', defaults)).rejects.toThrow();
    });
    it('lines rounds up with the local clock, every hour by default', () => {
        const r = round();
        expect(r.open).toBe(Date.UTC(2026, 11, 13, 6, 30)); // 12:00 PM IST
        expect(r.close).toBe(Date.UTC(2026, 11, 13, 7, 30)); // 1:00 PM IST
        expect(r.start).toBe(r.close);
        expect(r.end - r.start).toBe(60 * MIN);
        expect(r.window).toBe(5 * MIN);
        expect(r._id).toBe('test-' + r.close);
        expect(r.minimum).toBe(3000);
        // The next round starts exactly where this one closes
        expect(schedule(r.close, defaults, 'test', 330).open).toBe(r.close);
        // Shorter rounds still line up with the clock: 12:20 to 12:40 PM IST
        const short = round({ ...defaults, period: 20 });
        expect([short.open, short.close]).toEqual([Date.UTC(2026, 11, 13, 6, 50), Date.UTC(2026, 11, 13, 7, 10)]);
    });
    it('sends new-round alerts a few times a day and never at night', () => {
        const h = 60 * MIN;
        expect(announce(10 * h, 9, undefined, 4)).toBe(true);
        expect(announce(13 * h, 13, 10 * h, 4)).toBe(false); // 3 hours after the last one
        expect(announce(14 * h, 14, 10 * h, 4)).toBe(true); // 4 hours after
        expect(announce(2 * h, 2, undefined, 4)).toBe(false); // night
        expect(announce(8 * h, 8, undefined, 4)).toBe(false);
        expect(announce(22 * h, 22, undefined, 4)).toBe(false);
        expect(announce(21 * h, 21, 17 * h, 4)).toBe(true);
    });
    it('accepts whole-rupee bids from ₹30 and makes bidders raise by the step', () => {
        const r = round();
        for (const amount of [NaN, 0, 100.5, 3050, 2900, 10000100]) expect(() => accept(r, entry('a', amount), r.open)).toThrow();
        accept(r, entry('a'), r.open);
        expect(() => accept(r, entry('a', 3400), r.open + 1)).toThrow(/Raise/);
        accept(r, entry('a', 3500), r.open + 2);
        expect(() => accept(r, entry('b', 9000), r.close)).toThrow(/closed/);
        // Only the best bid of each bidder counts
        expect(ranked(r)).toHaveLength(1);
        expect(ranked(r)[0].amount).toBe(3500);
    });
    it('ranks by amount, breaks ties by time, and tells bidders pushed out of the top spots', () => {
        const r = round({ ...defaults, spots: 2 });
        accept(r, entry('a', 3000), r.open);
        accept(r, entry('b', 3000), r.open + 1);
        expect(ranked(r).map((b) => b.user)).toEqual(['a', 'b']);
        expect(cutoff(r)).toBe(3100);
        accept(r, entry('c', 5000), r.open + 2);
        expect(ranked(r).map((b) => b.user)).toEqual(['c', 'a', 'b']);
        expect(r.notifications).toEqual([expect.objectContaining({ user: 'b', kind: 'outbid', sent: false })]);
    });
    it('offers spots to the top bids, passes missed ones down, and closes the round', () => {
        const r = round({ ...defaults, spots: 2, prize: { title: '1 month of Claude Pro', minimum: 5000 } });
        const [a, b, c] = [accept(r, entry('a', 6000), r.open), accept(r, entry('b', 4000), r.open), accept(r, entry('c', 3000), r.open)];
        invite(r, r.close);
        expect(r.offers.map((o) => o.bid)).toEqual([a.id, b.id]);
        expect(r.notifications.filter((n) => n.kind === 'offer').map((n) => n.user)).toEqual(['a', 'b']);
        expect(award(r, a.id, 'pay_a', r.close + 1000)).toBe(true);
        expect(award(r, a.id, 'twice', r.close + 2000)).toBe(false);
        // b misses the window, so c gets the offer
        expect(award(r, b.id, 'late', r.close + r.window)).toBe(false);
        invite(r, r.close + r.window);
        expect(r.offers.at(-1)?.bid).toBe(c.id);
        expect(r.closed).toBe(false);
        expect(award(r, c.id, 'pay_c', r.close + r.window + 1000)).toBe(true);
        expect(invite(r, r.close + r.window + 2000)).toBe(true);
        expect(r.closed).toBe(true);
        // #1 bid reached the prize minimum
        expect(prizeWinner(r)?.user).toBe('a');
        expect(r.notifications.at(-1)).toMatchObject({ user: 'a', kind: 'prize' });
    });
    it('gives no prize below its minimum and makes no offers after half the featured time', () => {
        const r = round({ ...defaults, prize: { title: 'Prize', minimum: 50000 } });
        const a = accept(r, entry('a', 4000), r.open);
        accept(r, entry('b', 3000), r.open);
        invite(r, r.close);
        award(r, a.id, 'pay_a', r.close + 1);
        // b never pays. Past the last call nobody else is asked, and the round settles.
        invite(r, r.start + (r.end - r.start) / 2);
        expect(r.closed).toBe(true);
        expect(prizeWinner(r)).toBeUndefined();
        expect(r.notifications.some((n) => n.kind === 'prize')).toBe(false);
    });
    it('serializes competing bids from one bidder and keeps everyone else', async () => {
        const r = round();
        await Rounds.create(r);
        const add = (u: string, amount = 3000) => change(r._id, (d) => ({ value: accept(d, entry(u, amount), d.open), save: true }));
        const many = await Promise.allSettled(Array.from({ length: 8 }, (_, i) => add('user' + i)));
        expect(many.filter((x) => x.status === 'fulfilled')).toHaveLength(8);
        const same = await Promise.allSettled([add('same'), add('same')]);
        expect(same.filter((x) => x.status === 'fulfilled')).toHaveLength(1);
        const state = await Rounds.findById(r._id).lean<Round>();
        expect(state?.bids).toHaveLength(9);
    });
    it('requires captured INR with the matching order and amount, and awards once on retries', async () => {
        const now = Date.now();
        const r = round();
        r._id = 'test-proof';
        r.open = now - 60000;
        r.close = now - 2000;
        r.start = now - 2000;
        r.end = now + 20 * MIN;
        const b = accept(r, entry('winner'), r.open);
        invite(r, now);
        await Rounds.create(r);
        const p = await Payments.create({
            _id: b.id,
            order: 'order_1',
            round: r._id,
            status: 'ready',
            amount: 3000,
            user: 'winner',
            until: r.offers[0].until,
            updated: now,
        });
        const good = { status: 'captured', id: 'pay_1', order_id: 'order_1', currency: 'INR', amount: 3000 };
        for (const patch of [{ currency: 'USD' }, { status: 'authorized' }, { order_id: 'other' }, { amount: 900 }]) {
            fetchPayment.mockResolvedValueOnce({ ...good, ...patch });
            expect(await confirmPayment(p, 'pay_1')).toBe(false);
        }
        fetchPayment.mockResolvedValue(good);
        await Promise.all([confirmPayment(p, 'pay_1'), confirmPayment(p, 'pay_1')]);
        const row = await Rounds.findById(r._id).lean<Round>();
        expect(row?.awards).toEqual([expect.objectContaining({ bid: b.id, payment: 'pay_1' })]);
        expect(row?.notifications.map((n) => n.kind)).toEqual(['offer', 'paid']);
        expect((await Payments.findById(b.id))?.status).toBe('captured');
    });
});

it('runs a round from card ownership to bidding, payment, featuring, prize and removal', async () => {
    const now = Date.now();
    const { r } = await current();
    await Rounds.updateOne(
        { _id: r._id },
        { $set: { open: now - 20000, close: now + 60000, prize: { title: '1 month of Claude Pro', minimum: 5000 } } },
    );
    const config = defaultConfig({ usernames: ['octocat'], year: 2025, platform: 'github' });
    const card = await Purchase.create({ userId: 'member', kind: 'recap', status: 'PAID', amount: 1000, config, stats: [fixtureStats('octocat')] });
    // Only the card's owner can bid with it, and the round id must be the open one
    await expect(place('someone', r._id, 5000, String(card._id))).rejects.toThrow();
    await expect(place('member', 'test-1', 5000, String(card._id))).rejects.toThrow(/round/);
    const bid = await place('member', r._id, 5000, String(card._id), { contact: 'member@example.com' });
    expect((await account('member')).items[0]).toMatchObject({ state: 'In top 10', rank: 1 });

    const fanConfig = defaultConfig({ usernames: ['hubot'], year: 2025, platform: 'github' });
    const fanCard = await Purchase.create({ userId: 'fan', kind: 'recap', status: 'PAID', amount: 1000, config: fanConfig, stats: [fixtureStats('hubot')] });
    await place('fan', r._id, 3000, String(fanCard._id), { email: 'fan@example.com', contact: 'fan-private@example.com' });

    const board = await publicBoard(true);
    expect(board.bidding.top.map((s) => [s.handle, s.amount, s.state])).toEqual([
        ['octocat', 5000, 'bid'],
        ['hubot', 3000, 'bid'],
    ]);
    expect(board.bidding.bidders).toBe(2);
    expect(board.prize?.title).toBe('1 month of Claude Pro');
    // Public: a shared email. Private: account ids and contact addresses.
    expect(board.bidding.top[1].email).toBe('fan@example.com');
    expect(board.bidding.top[0].email).toBeUndefined();
    const raw = JSON.stringify(board);
    for (const secret of ['member', '"fan"', 'fan-private@example.com', 'member@example.com', String(card._id)])
        expect(raw).not.toContain(secret);
    expect(createOrder).not.toHaveBeenCalled();

    // Bidding closes: both are in the top 10 and get payment offers
    await Rounds.updateOne({ _id: r._id }, { $set: { close: now - 1, start: now - 1, end: now + 20 * MIN } });
    await Promise.all([settle(), settle()]);
    expect((await account('member')).items[0].state).toBe('Awaiting payment');
    expect((await Rounds.findById(r._id).lean<Round>())?.notifications.filter((n) => n.kind === 'offer')).toHaveLength(2);
    await expect(checkout('other', bid.id)).rejects.toThrow();
    createOrder.mockResolvedValue({ id: 'order_2' });
    await checkout('member', bid.id, 'member@example.com');
    await checkout('member', bid.id, 'member@example.com');
    expect(createOrder).toHaveBeenCalledTimes(1);
    const pay = await Payments.findById(bid.id).lean();
    fetchPayment.mockResolvedValue({ id: 'pay_2', status: 'captured', order_id: 'order_2', amount: 5000, currency: 'INR' });
    expect(await confirmPayment(pay!, 'pay_2')).toBe(true);

    const live = (await publicBoard(true)).live;
    expect(live?.top.map((s) => [s.handle, s.state])).toEqual([
        ['octocat', 'paid'],
        ['hubot', 'paying'],
    ]);
    expect((await account('member')).items[0].state).toBe('Featured');
    const ref = r._id + '_' + bid.id;
    expect(await featured(ref)).toBeTruthy();
    // The fan's unpaid spot has no public card
    expect(await featured(live!.top[1].ref)).toBeNull();

    // The fan's window passes, nobody is left, and the round settles with a prize for #1
    await Rounds.updateOne({ _id: r._id }, { $set: { 'offers.$[o].until': now - 1 } }, { arrayFilters: [{ 'o.bid': { $ne: bid.id } }] });
    await settle();
    expect((await Rounds.findById(r._id).lean<Round>())?.closed).toBe(true);
    expect((await account('fan')).items[0].state).toBe('Missed payment');
    vi.stubEnv('SPOTLIGHT_ADMIN_UIDS', 'operator');
    const owed = await prizes();
    expect(owed).toEqual([expect.objectContaining({ handle: 'octocat', contact: 'member@example.com', sent: 0 })]);
    await expect(markPrizeSent('member', r._id)).rejects.toThrow();
    await markPrizeSent('operator', r._id);
    expect((await prizes())[0].sent).toBeGreaterThan(0);

    await moderate('operator', ref, true);
    expect(await featured(ref)).toBeNull();
    expect((await publicBoard(true)).live?.top.map((s) => s.handle)).toEqual([]);
    expect((await Rounds.findById(r._id))?.audit.map((a) => a.action)).toEqual(['Prize sent', 'Hide ' + ref]);
});
