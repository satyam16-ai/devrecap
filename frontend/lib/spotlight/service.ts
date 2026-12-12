import 'server-only';
import { createHash } from 'node:crypto';
import { Rounds, Configs, Payments, Reports } from '@/models/Spotlight';
import Purchase, { type IPurchase } from '@/models/Purchase';
import { isPurchaseId } from '../payments/purchases';
import { getRazorpay, razorpayKeys, verifyPaymentSignature } from '../payments/razorpay';
import { schedule, Rule, ranked, accept, award, invite, candidate } from './engine';
import { defaults, DAY, type Settings, type Payment, type Mode, type Round, type Account, type Board, type Card } from './types';

export const isAdmin = (user: string) =>
    !!user &&
    (process.env.SPOTLIGHT_ADMIN_UIDS || '')
        .split(',')
        .map((s) => s.trim())
        .includes(user);
export function mode(): Mode {
    const key = razorpayKeys()?.keyId;
    if (!process.env.SPOTLIGHT_JOB_SECRET?.trim() || !process.env.RAZORPAY_WEBHOOK_SECRET) return 'off';
    if (process.env.SPOTLIGHT_MODE === 'test' && key?.startsWith('rzp_test_')) return 'test';
    if (process.env.SPOTLIGHT_MODE === 'live' && process.env.SPOTLIGHT_LIVE_APPROVED === 'yes' && key?.startsWith('rzp_live_'))
        return 'live';
    return 'off';
}
export const zone = () => process.env.SPOTLIGHT_TIME_ZONE || 'Asia/Kolkata';
export function planned(now: number, settings = defaults) {
    // Anchor to a fixed offset, even through DST. Placement periods always last exactly 24h.
    const tz = new Intl.DateTimeFormat('en', { timeZone: zone(), timeZoneName: 'longOffset' })
        .formatToParts(Date.UTC(2026, 0, 1))
        .find((x) => x.type === 'timeZoneName')?.value;
    const m = tz?.match(/([+-])(\d+):(\d+)/);
    return schedule(now, settings, mode(), m ? (+m[2] * 60 + +m[3]) * (m[1] === '-' ? -1 : 1) : 0);
}
export async function current() {
    const settings = (await Configs.findById('settings').lean())?.settings ?? defaults;
    const seed = planned(Date.now(), settings);
    if (seed.mode === 'off') return { r: seed, settings };
    const existing = await Rounds.findById(seed._id).lean<Round>();
    if (existing) return { r: existing, settings };
    const r = await Rounds.findOneAndUpdate(
        { _id: seed._id },
        { $setOnInsert: seed },
        { upsert: true, returnDocument: 'after' },
    ).lean<Round>();
    if (!r) throw new Rule('Could not load this auction.');
    return { r, settings };
}

// Only the writer with the observed revision may commit. Re-evaluate business rules on every retry.
export async function change<T>(id: string, run: (r: Round, now: number) => { value: T; save: boolean; before?: number }) {
    for (let tries = 0; tries < 24; tries++) {
        const r = await Rounds.findById(id).lean<Round>();
        if (!r) throw new Rule('Round unavailable.');
        const result = run(r, Date.now());
        if (!result.save) return result.value;
        const rev = r.rev++;
        const write = await Rounds.replaceOne(
            { _id: id, rev, ...(result.before ? { $expr: { $lt: ['$$NOW', new Date(result.before)] } } : {}) },
            r,
        );
        if (write.modifiedCount) return result.value;
    }
    throw new Rule('Bidding changed. Refresh and retry.');
}
export async function place(user: string, round: string, position: number, amount: number, card: string) {
    const { r, settings } = await current();
    if (settings.paused || r.mode === 'off' || r._id !== round || !isPurchaseId(card))
        throw new Rule('Bidding is unavailable for that round.');
    const p = await Purchase.findOne({ _id: card, userId: user, status: 'PAID', kind: 'recap' })
        .select('config')
        .lean<IPurchase>();
    if (!p) throw new Rule('Choose a paid solo card you own.');
    return change(r._id, (doc, now) => ({
        value: accept(
            doc,
            { user, amount, position, card, consent: true, platform: p.config.platform, handle: p.config.usernames[0] },
            now,
        ),
        save: true,
        before: doc.close,
    }));
}
// Profile photos on the public board come only from the platforms' own image hosts
const AVATAR_HOSTS = new Set(['avatars.githubusercontent.com', 'assets.leetcode.com']);
function avatarFor(url?: string): string | undefined {
    try {
        const u = new URL(url ?? '');
        return u.protocol === 'https:' && AVATAR_HOSTS.has(u.hostname) ? u.toString() : undefined;
    } catch {
        return undefined;
    }
}
export async function publicBoard(connected: boolean): Promise<Board> {
    const now = Date.now();
    const { r, settings } = connected ? await current() : { r: planned(now), settings: defaults };
    const past = connected
        ? await Rounds.find({ mode: r.mode, start: { $lte: now }, 'slots.award.bid': { $exists: true } })
              .sort({ start: -1 })
              .limit(30)
              .lean<Round[]>()
        : [];
    const wins = past.flatMap((day) =>
        day.slots.flatMap((s) => {
            const bid = day.bids.find((b) => b.id === s.award?.bid);
            return bid && !s.hidden ? [{ day, bid }] : [];
        }),
    );
    const purchases = wins.length
        ? await Purchase.find({ _id: { $in: wins.map((w) => w.bid.card) }, status: 'PAID' })
              .select('config.format stats.year stats.total stats.totalLabel stats.longestStreak stats.avatarUrl')
              .lean<IPurchase[]>()
        : [];
    const cards: Card[] = wins.flatMap(({ day, bid }) => {
        const p = purchases.find((p) => String(p._id) === bid.card),
            s = p?.stats[0];
        return p && s
            ? [
                  {
                      id: day._id + '_' + bid.position,
                      handle: bid.handle,
                      avatar: avatarFor(s.avatarUrl),
                      position: bid.position,
                      platform: bid.platform,
                      total: s.total,
                      label: s.totalLabel,
                      streak: s.longestStreak,
                      year: s.year,
                      format: p.config.format,
                      from: day.start,
                      until: day.end,
                  },
              ]
            : [];
    });
    return {
        now,
        zone: zone(),
        mode: connected ? r.mode : 'off',
        paused: settings.paused,
        open: r.open,
        close: r.close,
        start: r.start,
        end: r.end,
        history: cards.filter((c) => c.until <= now).slice(0, 60),
        positions: r.slots.map((slot) => {
            const top = ranked(r, slot)[0];
            return {
                position: slot.position,
                highest: top?.amount ?? 0,
                minimum: top ? top.amount + slot.step : slot.opening,
                step: slot.step,
                card: cards.find((c) => c.position === slot.position && c.until > now),
            };
        }),
    };
}
export async function featured(id: string) {
    const [round, pos] = id.split('_');
    const day = await Rounds.findOne({ _id: round, mode: mode(), start: { $lte: Date.now() } }).lean<Round>();
    const slot = day?.slots[Number(pos) - 1];
    const bid = day?.bids.find((b) => b.id === slot?.award?.bid);
    return bid && !slot?.hidden ? Purchase.findOne({ _id: bid.card, status: 'PAID', userId: bid.user }).lean<IPurchase>() : null;
}
export async function account(user: string): Promise<Account> {
    const [rounds, cards, payments] = await Promise.all([
        Rounds.find({ 'bids.user': user }).sort({ start: -1 }).limit(90).lean<Round[]>(),
        Purchase.find({ userId: user, status: 'PAID', kind: 'recap' })
            .select('config createdAt')
            .sort({ createdAt: -1 })
            .limit(60)
            .lean<IPurchase[]>(),
        Payments.find({ user }).sort({ updated: -1 }).limit(100).lean<Payment[]>(),
    ]);
    const now = Date.now();
    return {
        admin: isAdmin(user),
        cards: cards.map((p) => ({
            id: String(p._id),
            title:
                p.config.usernames[0] +
                ' · ' +
                p.config.year +
                ' · ' +
                p.config.template +
                ' / ' +
                p.config.palette +
                ' · ' +
                String(p._id).slice(-5),
        })),
        notices: rounds.flatMap((r) => r.notifications.filter((n) => n.user === user).reverse()),
        items: rounds.flatMap((r) =>
            r.bids
                .filter((b) => b.user === user)
                .reverse()
                .map((b) => {
                    const slot = r.slots[b.position - 1],
                        winner = slot.award?.bid === b.id,
                        offer = candidate(r, b.id, now),
                        payment = payments.find((p) => p._id === b.id);
                    const state = slot.hidden
                        ? 'Hidden'
                        : payment?.status === 'review'
                          ? 'Payment review'
                          : winner
                            ? now >= r.end
                                ? 'Expired'
                                : now >= r.start
                                  ? 'Featured'
                                  : 'Won'
                            : offer
                              ? 'Awaiting payment'
                              : now < r.close
                                ? ranked(r, slot)[0]?.id === b.id
                                    ? 'Leading'
                                    : 'Outbid'
                                : slot.award || r.closed || now >= r.start || slot.offers.some((o) => o.bid === b.id)
                                  ? 'Unsuccessful'
                                  : 'Settling';
                    return { ...b, start: r.start, end: r.end, state, until: offer?.offer.until, payment };
                }),
        ),
    };
}
function provider(round: string) {
    const keys = razorpayKeys(),
        client = getRazorpay();
    if (!keys || !client || mode() === 'off' || !round.startsWith(mode() + '-'))
        throw new Rule('Spotlight checkout is disabled.');
    return { keys, client };
}
export async function checkout(user: string, bid: string) {
    const day = await Rounds.findOne({ 'bids.id': bid, 'bids.user': user }).lean<Round>();
    const current = day && candidate(day, bid, Date.now());
    if (!day || !current || current.entry.user !== user) throw new Rule('This offer is unavailable or expired.');
    const { client, keys } = provider(day._id);
    const now = Date.now();
    let p = await Payments.findById(bid).lean<Payment>();
    if (!p || (p.status === 'creating' && now - p.updated > 90000)) {
        // Never return an order until its ID is durable. Reclaim a crashed creator after the checkout lease.
        try {
            if (p) {
                const claim = await Payments.updateOne(
                    { _id: bid, status: 'creating', updated: p.updated },
                    { $set: { updated: now } },
                );
                if (!claim.modifiedCount) throw new Rule('Busy');
            } else
                await Payments.create({
                    _id: bid,
                    user,
                    round: day._id,
                    amount: current.entry.amount,
                    until: current.offer.until,
                    status: 'creating',
                    updated: now,
                });
        } catch {
            throw new Rule('An order is being prepared. Retry shortly.');
        }
        const order = await client.orders.create({
            receipt: 'sp_' + bid,
            amount: current.entry.amount,
            currency: 'INR',
            notes: { spotlight: bid },
        });
        p = await Payments.findOneAndUpdate(
            { _id: bid, status: 'creating', updated: now },
            { $set: { order: order.id, status: 'ready' } },
            { returnDocument: 'after' },
        ).lean<Payment>();
    }
    if (p?.status !== 'ready' || !p.order || p.until <= Date.now())
        throw new Rule('Order unavailable. Check your payment history before retrying.');
    return { key: keys.keyId, order_id: p.order, amount: p.amount, currency: 'INR', remainingMs: p.until - Date.now() };
}

export async function confirmPayment(p: Payment, id: string) {
    if (p.status === 'captured' && p.capture === id) return true;
    if (!p.order || p.status !== 'ready') return false;
    const { client } = provider(p.round);
    const capture = await client.payments.fetch(id);
    if (
        capture.status !== 'captured' ||
        capture.order_id !== p.order ||
        Number(capture.amount) !== p.amount ||
        capture.currency !== 'INR' ||
        capture.id !== id
    )
        return false;
    const ok = await change(p.round, (r, now) => {
        const existing = r.slots.find((s) => s.award?.bid === p._id)?.award;
        if (existing) return { value: existing.payment === id, save: false };
        const valid = award(r, p._id, id, now);
        return { value: valid, save: valid, before: p.until };
    });
    await Payments.updateOne(
        { _id: p._id, status: 'ready' },
        { $set: { capture: id, status: ok ? 'captured' : 'review', updated: Date.now() } },
    );
    return ok;
}
export async function verify(user: string, bid: string, order: string, payment: string, signature: string) {
    const p = await Payments.findOne({ _id: bid, user, order }).lean<Payment>();
    if (!p || !verifyPaymentSignature(order, payment, signature, provider(p.round).keys.keySecret))
        throw new Rule('Payment validation failed.');
    if (!(await confirmPayment(p, payment))) throw new Rule('Capture pending or deadline passed. Check payment history.');
}
export async function reconcileSpotlight(order: string) {
    const p = await Payments.findOne({ order, status: 'ready' }).lean<Payment>();
    if (p && p.round.startsWith(mode() + '-')) await checkOrder(p);
}
async function checkOrder(p: Payment) {
    if (!p.order) return;
    const { client } = provider(p.round);
    const { items } = await client.orders.fetchPayments(p.order);
    const capture = items.find((x) => x.status === 'captured');
    if (capture) await confirmPayment(p, capture.id);
    else await Payments.updateOne({ _id: p._id }, { $set: { updated: Date.now() } });
}
export async function settle() {
    if (mode() === 'off') return;
    await current();
    const now = Date.now();
    const due = await Rounds.find({ mode: mode(), close: { $lte: now }, closed: false })
        .select('_id')
        .lean();
    for (const day of due) await change(String(day._id), (r, time) => ({ value: true, save: invite(r, time) }));
    const pending = await Payments.find({ round: { $regex: '^' + mode() + '-' }, status: 'ready', until: { $gt: now - DAY } })
        .sort({ updated: 1 })
        .limit(30)
        .lean<Payment[]>();
    for (const p of pending)
        try {
            await checkOrder(p);
        } catch {
            console.error('Unable to reconcile Spotlight payment', p._id);
        }
}
export async function report(user: string, ref: string, reason: string) {
    if (!(await featured(ref))) throw new Rule('Placement unavailable.');
    const id = createHash('sha256')
        .update(user + '_' + ref)
        .digest('hex');
    await Reports.updateOne(
        { _id: id },
        { $setOnInsert: { user, ref, reason, at: Date.now(), resolved: false } },
        { upsert: true },
    );
}
export async function configure(actor: string, settings: Settings) {
    if (!isAdmin(actor)) throw new Rule('Admin access required.');
    await Configs.updateOne(
        { _id: 'settings' },
        { $set: { settings }, $push: { audit: { actor, at: Date.now(), action: JSON.stringify(settings) } } },
        { upsert: true },
    );
}
export async function moderate(actor: string, ref: string, hidden: boolean) {
    if (!isAdmin(actor)) throw new Rule('Admin access required.');
    const [id, pos] = ref.split('_');
    await change(id, (r, now) => {
        const slot = r.slots[+pos - 1];
        if (!slot?.award) throw new Rule('No featured card here.');
        slot.hidden = hidden;
        r.audit.push({ actor, at: now, action: (hidden ? 'Hide ' : 'Restore ') + ref });
        return { value: true, save: true };
    });
}
