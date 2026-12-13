import 'server-only';
import { createHash } from 'node:crypto';
import { Rounds, Configs, Payments, Reports } from '@/models/Spotlight';
import Purchase, { type IPurchase } from '@/models/Purchase';
import { SITE_URL } from '@/lib/site';
import { isPurchaseId } from '../payments/purchases';
import { getRazorpay, razorpayKeys, verifyPaymentSignature } from '../payments/razorpay';
import { schedule, Rule, ranked, standings, cutoff, accept, award, invite, candidate, prizeWinner, announce } from './engine';
import { lasting } from './format';
import { pushKey, pushToAll, pushToUser, email } from './alerts';
import {
    defaults,
    DAY,
    MIN,
    money,
    type Settings,
    type Payment,
    type Mode,
    type Round,
    type Entry,
    type Notice,
    type Account,
    type Board,
    type Spot,
    type Winner,
} from './types';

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
export function planned(now: number, settings: Settings = defaults) {
    // Round boundaries follow the local clock at a fixed offset, so rounds start at :00, :20 and :40
    const tz = new Intl.DateTimeFormat('en', {
        timeZone: zone(),
        timeZoneName: 'longOffset',
    })
        .formatToParts(Date.UTC(2026, 0, 1))
        .find((x) => x.type === 'timeZoneName')?.value;
    const m = tz?.match(/([+-])(\d+):(\d+)/);
    return schedule(now, settings, mode(), m ? (+m[2] * 60 + +m[3]) * (m[1] === '-' ? -1 : 1) : 0);
}
// The hour of the day in the Spotlight time zone, 0 to 23
function localHour(at: number) {
    return Number(
        new Intl.DateTimeFormat('en-GB', {
            hour: '2-digit',
            hourCycle: 'h23',
            timeZone: zone(),
        }).format(at),
    );
}
// Saved settings on top of the defaults. Settings saved by the older day-long format are ignored.
export async function loadSettings(): Promise<Settings> {
    const saved = (await Configs.findById('settings').lean())?.settings as Partial<Settings> | undefined;
    if (!saved || typeof saved.period !== 'number') return defaults;
    return {
        ...defaults,
        ...saved,
        prize: { ...defaults.prize, ...saved.prize },
    };
}
// The round taking bids right now, created on first use
export async function current() {
    const settings = await loadSettings();
    const seed = planned(Date.now(), settings);
    if (seed.mode === 'off') return { r: seed, settings };
    const existing = await Rounds.findById(seed._id).lean<Round>();
    if (existing) return { r: existing, settings };
    const r = await Rounds.findOneAndUpdate(
        { _id: seed._id },
        { $setOnInsert: seed },
        { upsert: true, returnDocument: 'after' },
    ).lean<Round>();
    if (!r) throw new Rule('Could not load this round.');
    return { r, settings };
}
// The round whose winners are featured right now
async function liveRound(m: Mode, now: number) {
    return Rounds.findOne({ mode: m, start: { $lte: now }, end: { $gt: now } })
        .sort({ start: -1 })
        .lean<Round>();
}

// Only the writer with the observed revision may commit. Business rules run again on every retry.
export async function change<T>(id: string, run: (r: Round, now: number) => { value: T; save: boolean; before?: number }) {
    for (let tries = 0; tries < 24; tries++) {
        const r = await Rounds.findById(id).lean<Round>();
        if (!r) throw new Rule('Round unavailable.');
        const result = run(r, Date.now());
        if (!result.save) return result.value;
        const rev = r.rev++;
        const write = await Rounds.replaceOne(
            {
                _id: id,
                rev,
                ...(result.before ? { $expr: { $lt: ['$$NOW', new Date(result.before)] } } : {}),
            },
            r,
        );
        if (write.modifiedCount) return result.value;
    }
    throw new Rule('Bidding changed. Refresh and retry.');
}

export async function place(
    user: string,
    round: string,
    amount: number,
    card: string,
    share: { email?: string; contact?: string } = {},
) {
    const { r, settings } = await current();
    if (settings.paused || r.mode === 'off') throw new Rule('Bidding is paused right now.');
    if (r._id !== round) throw new Rule('That round just closed. Check the new round and bid again.');
    if (!isPurchaseId(card)) throw new Rule('Choose a paid solo card you own.');
    const p = await Purchase.findOne({
        _id: card,
        userId: user,
        status: 'PAID',
        kind: 'recap',
    })
        .select('config')
        .lean<IPurchase>();
    if (!p) throw new Rule('Choose a paid solo card you own.');
    return change(r._id, (doc, now) => ({
        value: accept(
            doc,
            {
                user,
                amount,
                card,
                consent: true,
                platform: p.config.platform,
                handle: p.config.usernames[0],
                ...(share.email ? { email: share.email } : {}),
                ...(share.contact ? { contact: share.contact } : {}),
            },
            now,
        ),
        save: true,
        before: doc.close,
    }));
}

// Purchases keep the profile photo as a large embedded image, so the board links to a small copy instead
const photoUrl = (round: string, bid: string) => `/api/spotlight?view=photo&id=${round}_${bid}`;
function splitRef(ref: string) {
    const i = ref.indexOf('_');
    return { round: ref.slice(0, i), bid: ref.slice(i + 1) };
}
// The paid card behind a bid shown on the board, for its profile photo
export async function spotPurchase(ref: string) {
    const { round, bid } = splitRef(ref);
    const r = await Rounds.findOne({ _id: round, mode: mode() }).lean<Round>();
    const entry = r?.bids.find((b) => b.id === bid);
    if (!r || !entry || r.hidden.includes(bid) || !isPurchaseId(entry.card)) return null;
    return Purchase.findOne({ _id: entry.card, status: 'PAID' }).select('stats.avatarUrl').lean<IPurchase>();
}
// A paid, visible placement whose featured time has begun: its card image is public
export async function featured(ref: string) {
    const { round, bid } = splitRef(ref);
    const r = await Rounds.findOne({
        _id: round,
        mode: mode(),
        start: { $lte: Date.now() },
    }).lean<Round>();
    const entry = r?.awards.some((a) => a.bid === bid) && !r.hidden.includes(bid) ? r.bids.find((b) => b.id === bid) : undefined;
    return entry
        ? Purchase.findOne({
              _id: entry.card,
              status: 'PAID',
              userId: entry.user,
          }).lean<IPurchase>()
        : null;
}

// Winners of a round: paid spots plus winners still inside their payment window, highest bid first
function winners(r: Round, now: number) {
    const paid = new Set(r.awards.map((a) => a.bid));
    const paying = new Set(r.offers.filter((o) => o.until > now && now < r.end).map((o) => o.bid));
    return ranked(r)
        .filter((b) => paid.has(b.id) || paying.has(b.id))
        .map((b) => ({
            entry: b,
            state: paid.has(b.id) ? ('paid' as const) : ('paying' as const),
        }));
}

// Lets a busy board move rounds along between job runs. At most once every few seconds per server.
let advanced = 0;
export async function advance() {
    const m = mode(),
        now = Date.now();
    if (m === 'off' || now - advanced < 5000) return false;
    advanced = now;
    const due = await Rounds.find({
        mode: m,
        close: { $lte: now },
        closed: false,
    })
        .select('_id')
        .sort({ close: 1 })
        .limit(3)
        .lean();
    let changed = false;
    for (const d of due)
        if (
            await change(String(d._id), (r, t) => {
                const moved = invite(r, t);
                return { value: moved, save: moved };
            })
        )
            changed = true;
    return changed;
}

export async function publicBoard(connected: boolean): Promise<Board> {
    const now = Date.now();
    const { r, settings } = connected ? await current() : { r: planned(now), settings: defaults };
    const m = connected ? r.mode : 'off';
    const [live, past] =
        m === 'off'
            ? [null, []]
            : await Promise.all([
                  liveRound(m, now),
                  Rounds.find({
                      mode: m,
                      end: { $lte: now },
                      'awards.0': { $exists: true },
                  })
                      .sort({ start: -1 })
                      .limit(12)
                      .lean<Round[]>(),
              ]);
    const bidding = ranked(r).slice(0, r.spots);
    const featuredNow = live ? winners(live, now) : [];
    const firsts = past.flatMap((day) => {
        const top = standings(day)[0]?.entry;
        return top ? [{ day, entry: top }] : [];
    });
    // Display names and card formats come from the cards people bid with
    const cardIds = [...bidding, ...featuredNow.map((w) => w.entry), ...firsts.map((f) => f.entry)]
        .map((b) => b.card)
        .filter(isPurchaseId);
    const cards = cardIds.length
        ? await Purchase.find({ _id: { $in: [...new Set(cardIds)] } })
              .select('stats.name config.format')
              .lean<IPurchase[]>()
        : [];
    const cardOf = (id: string) => cards.find((p) => String(p._id) === id);
    const spot = (round: Round, b: Entry, rank: number, state: Spot['state']): Spot => ({
        ref: round._id + '_' + b.id,
        rank,
        amount: b.amount,
        state,
        handle: b.handle,
        platform: b.platform,
        avatar: photoUrl(round._id, b.id),
        name: cardOf(b.card)?.stats[0]?.name || undefined,
        email: b.email || undefined,
        format: cardOf(b.card)?.config.format ?? 'card',
    });
    const history: Winner[] = firsts.map(({ day, entry }) => ({
        ...spot(day, entry, 1, 'paid'),
        start: day.start,
        end: day.end,
    }));
    return {
        now,
        mode: m,
        zone: zone(),
        paused: settings.paused,
        period: settings.period * MIN,
        window: r.window,
        spots: r.spots,
        minimum: r.minimum,
        step: r.step,
        ...(r.prize?.title ? { prize: r.prize } : {}),
        ...(m !== 'off' && pushKey() ? { push: pushKey() } : {}),
        bidding: {
            id: r._id,
            open: r.open,
            close: r.close,
            start: r.start,
            end: r.end,
            bidders: ranked(r).length,
            cutoff: cutoff(r),
            top: bidding.map((b, i) => spot(r, b, i + 1, 'bid')),
        },
        live: live
            ? {
                  id: live._id,
                  start: live.start,
                  end: live.end,
                  top: featuredNow.map((w, i) => spot(live, w.entry, i + 1, w.state)),
              }
            : null,
        history,
    };
}

export async function account(user: string): Promise<Account> {
    const [rounds, cards, payments] = await Promise.all([
        Rounds.find({ 'bids.user': user }).sort({ start: -1 }).limit(60).lean<Round[]>(),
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
            title: `${p.config.usernames[0]} · ${p.config.year} · ${p.config.template} / ${p.config.palette} · ${String(p._id).slice(-5)}`,
        })),
        notices: rounds.flatMap((r) => r.notifications.filter((n) => n.user === user).reverse()).slice(0, 30),
        items: rounds.flatMap((r) => {
            // Only a bidder's best bid in a round counts
            const mine = r.bids.filter((b) => b.user === user);
            const best = mine.reduce((a, b) => (b.amount > a.amount ? b : a), mine[0]);
            if (!best) return [];
            const order = ranked(r),
                rank = order.findIndex((b) => b.id === best.id) + 1,
                won = r.awards.some((a) => a.bid === best.id),
                offer = candidate(r, best.id, now),
                offered = r.offers.some((o) => o.bid === best.id),
                payment = payments.find((p) => p._id === best.id);
            const state = r.hidden.includes(best.id)
                ? 'Hidden'
                : payment?.status === 'review'
                  ? 'Payment review'
                  : won
                    ? now >= r.end
                        ? 'Ended'
                        : now >= r.start
                          ? 'Featured'
                          : 'Won'
                    : offer
                      ? 'Awaiting payment'
                      : now < r.close
                        ? rank && rank <= r.spots
                            ? `In top ${r.spots}`
                            : 'Outbid'
                        : offered
                          ? 'Missed payment'
                          : r.closed
                            ? `Not in top ${r.spots}`
                            : 'Waiting list';
            return [
                {
                    id: best.id,
                    round: r._id,
                    amount: best.amount,
                    at: best.at,
                    handle: best.handle,
                    open: r.open,
                    close: r.close,
                    start: r.start,
                    end: r.end,
                    state,
                    ...(rank ? { rank } : {}),
                    ...(offer ? { until: offer.offer.until } : {}),
                    ...(payment ? { payment: { ...payment, contact: undefined } } : {}),
                },
            ];
        }),
    };
}

function provider(round: string) {
    const keys = razorpayKeys(),
        client = getRazorpay();
    if (!keys || !client || mode() === 'off' || !round.startsWith(mode() + '-'))
        throw new Rule('Spotlight checkout is disabled.');
    return { keys, client };
}
// `contact` is the payer's sign-in email. It is kept private and used only to deliver a prize.
export async function checkout(user: string, bid: string, contact?: string) {
    const day = await Rounds.findOne({
        'bids.id': bid,
        'bids.user': user,
    }).lean<Round>();
    const current = day && candidate(day, bid, Date.now());
    if (!day || !current || current.entry.user !== user) throw new Rule('This offer is unavailable or expired.');
    const { client, keys } = provider(day._id);
    const now = Date.now();
    let p = await Payments.findById(bid).lean<Payment>();
    if (!p || (p.status === 'creating' && now - p.updated > 90000)) {
        // Never return an order until its ID is saved. Take over from a crashed attempt after a short lease.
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
                    ...(contact ? { contact } : {}),
                    status: 'creating',
                    updated: now,
                });
        } catch {
            throw new Rule('An order is being prepared. Retry shortly.');
        }
        const order = await client.orders.create({
            receipt: 'sp_' + bid.slice(0, 30),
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
    return {
        key: keys.keyId,
        order_id: p.order,
        amount: p.amount,
        currency: 'INR',
        remainingMs: p.until - Date.now(),
    };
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
        const existing = r.awards.find((a) => a.bid === p._id);
        if (existing) return { value: existing.payment === id, save: false };
        const valid = award(r, p._id, id, now);
        return { value: valid, save: valid, before: p.until };
    });
    // A capture after the deadline is kept for review, so the operator can refund it
    await Payments.updateOne(
        { _id: p._id, status: 'ready' },
        {
            $set: {
                capture: id,
                status: ok ? 'captured' : 'review',
                updated: Date.now(),
            },
        },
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
    if (p && p.round.startsWith(mode() + '-')) {
        await checkOrder(p);
        await dispatch();
    }
}
async function checkOrder(p: Payment) {
    if (!p.order) return;
    const { client } = provider(p.round);
    const { items } = await client.orders.fetchPayments(p.order);
    const capture = items.find((x) => x.status === 'captured');
    if (capture) await confirmPayment(p, capture.id);
    else await Payments.updateOne({ _id: p._id }, { $set: { updated: Date.now() } });
}

const titles: Record<Notice['kind'], string> = {
    outbid: 'You were outbid in Spotlight',
    offer: 'You won a Spotlight spot',
    paid: 'You are featured on DevRecap',
    prize: 'You won the Spotlight prize',
};
// Sends unsent notices by browser alert, and by email to bidders who asked for email.
// Each notice is claimed in the round document first, so it goes out once even with several servers.
export async function dispatch() {
    const m = mode();
    if (m === 'off') return;
    const rounds = await Rounds.find({
        mode: m,
        close: { $gte: Date.now() - DAY },
        'notifications.sent': false,
    })
        .select('_id')
        .limit(20)
        .lean();
    for (const { _id } of rounds) {
        const claimed = await change(String(_id), (r) => {
            const list: (Notice & { to?: string })[] = [];
            for (const n of r.notifications) {
                if (n.sent !== false) continue;
                // One outbid email per bidder per round is enough. Browser alerts replace each other.
                const repeat =
                    n.kind === 'outbid' &&
                    r.notifications.some((o) => o !== n && o.kind === 'outbid' && o.user === n.user && o.sent);
                const contact = r.bids.filter((b) => b.user === n.user && b.contact).at(-1)?.contact;
                n.sent = true;
                list.push({ ...n, ...(contact && !repeat ? { to: contact } : {}) });
            }
            return { value: list, save: list.length > 0 };
        });
        for (const n of claimed)
            try {
                await pushToUser(n.user, {
                    title: titles[n.kind],
                    body: n.text,
                    url: '/my-bids',
                    tag: 'spotlight-' + n.kind,
                });
                if (n.to)
                    await email(
                        n.to,
                        titles[n.kind],
                        `${n.text}\n\nOpen My bids: ${SITE_URL}/my-bids\n\nYou get this email because you asked for updates when you placed a Spotlight bid on DevRecap.`,
                    );
            } catch (e) {
                console.error('[spotlight] alert failed', (e as Error).message);
            }
    }
}

// The every-minute job: open the next round, alert subscribers, ask winners to pay, check payments, send alerts
export async function settle() {
    const m = mode();
    if (m === 'off') return;
    const { r, settings } = await current();
    const now = Date.now();
    // A "new round" alert while the round is young, but only a few times a day and never at night
    if (!settings.paused && !r.broadcast && now - r.open < (r.close - r.open) / 2) {
        const last = await Rounds.findOne({ mode: m, broadcast: true })
            .sort({ start: -1 })
            .select('open')
            .lean<Pick<Round, 'open'>>();
        const claimed =
            announce(r.open, localHour(r.open), last?.open, settings.alertGap) &&
            (await change(r._id, (doc) =>
                doc.broadcast ? { value: false, save: false } : ((doc.broadcast = true), { value: true, save: true }),
            ));
        if (claimed) {
            const prize = r.prize?.title ? ` #1 with ${money(r.prize.minimum)} or more wins ${r.prize.title}.` : '';
            await pushToAll({
                title: 'A new Spotlight round is open',
                body: `Bid from ${money(r.minimum)}. The top ${r.spots} get featured on DevRecap for ${lasting((r.close - r.open) / MIN)}.${prize}`,
                url: '/#spotlight',
                tag: 'spotlight-round',
            });
        }
    }
    const due = await Rounds.find({
        mode: m,
        close: { $lte: now },
        closed: false,
    })
        .select('_id')
        .lean();
    for (const d of due)
        await change(String(d._id), (doc, t) => ({
            value: true,
            save: invite(doc, t),
        }));
    const pending = await Payments.find({
        round: { $regex: '^' + m + '-' },
        status: 'ready',
        until: { $gt: now - DAY },
    })
        .sort({ updated: 1 })
        .limit(30)
        .lean<Payment[]>();
    for (const p of pending)
        try {
            await checkOrder(p);
        } catch {
            console.error('Unable to reconcile Spotlight payment', p._id);
        }
    await dispatch();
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
        {
            $set: { settings },
            $push: {
                audit: { actor, at: Date.now(), action: JSON.stringify(settings) },
            },
        },
        { upsert: true },
    );
}
export async function moderate(actor: string, ref: string, hidden: boolean) {
    if (!isAdmin(actor)) throw new Rule('Admin access required.');
    const { round, bid } = splitRef(ref);
    await change(round, (r, now) => {
        if (!r.bids.some((b) => b.id === bid)) throw new Rule('No bid here.');
        r.hidden = hidden ? [...new Set([...r.hidden, bid])] : r.hidden.filter((h) => h !== bid);
        r.audit.push({
            actor,
            at: now,
            action: (hidden ? 'Hide ' : 'Restore ') + ref,
        });
        return { value: true, save: true };
    });
}
// Prizes the operator owes, newest first, with the winner's private contact for delivery
export async function prizes() {
    const rounds = await Rounds.find({
        mode: mode(),
        closed: true,
        'prize.title': { $exists: true, $ne: '' },
        'awards.0': { $exists: true },
    })
        .sort({ start: -1 })
        .limit(60)
        .lean<Round[]>();
    const won = rounds.flatMap((r) => {
        const top = prizeWinner(r);
        return top ? [{ r, top }] : [];
    });
    const pays = won.length
        ? await Payments.find({ _id: { $in: won.map((w) => w.top.id) } })
              .select('contact')
              .lean<Payment[]>()
        : [];
    return won.map(({ r, top }) => ({
        round: r._id,
        start: r.start,
        prize: r.prize!.title,
        amount: top.amount,
        handle: top.handle,
        platform: top.platform,
        contact: pays.find((p) => p._id === top.id)?.contact || top.contact || '',
        sent: r.prizeSent ?? 0,
    }));
}
export async function markPrizeSent(actor: string, round: string) {
    if (!isAdmin(actor)) throw new Rule('Admin access required.');
    await change(round, (r, now) => {
        if (!prizeWinner(r)) throw new Rule('This round has no prize winner.');
        r.prizeSent = now;
        r.audit.push({ actor, at: now, action: 'Prize sent' });
        return { value: true, save: true };
    });
}
