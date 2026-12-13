import 'server-only';
import type { PipelineStage, QueryFilter } from 'mongoose';
import Purchase, { type IPurchase } from '@/models/Purchase';
import User, { type IUser } from '@/models/User';
import { Rounds, Payments, Alerts } from '@/models/Spotlight';
import type { Payment } from '@/lib/spotlight/types';
import { getRazorpay, razorpayKeys } from '@/lib/payments/razorpay';
import { markPaid } from '@/lib/payments/purchases';
import { recordRefund } from '@/lib/payments/refunds';
import { mode, current, reconcileSpotlight } from '@/lib/spotlight/service';
import {
    ZONE,
    stamp,
    statusLabel,
    type Check,
    type Day,
    type Money,
    type Overview,
    type Page,
    type PaymentRow,
    type PayStatus,
    type UserRow,
    type payStatuses,
    type payTypes,
} from './types';

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;
const IST = 330 * MIN; // India has no daylight saving, so a fixed offset is exact

export const startOfDay = (t: number) => Math.floor((t + IST) / DAY) * DAY - IST;
export const dayKey = (t: number) => new Date(t + IST).toISOString().slice(0, 10);
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const clamp = (n: number, lo: number, hi: number) => Math.min(Math.max(Math.floor(n) || lo, lo), hi);

// Money that really arrived: card orders paid through Razorpay, and Spotlight captures for this mode's rounds
const cardPaid = { status: 'PAID', paidVia: 'razorpay' } as const;
const received: Payment['status'][] = ['captured', 'review', 'refunded'];
const spotPaid = () => ({
    status: { $in: received },
    round: { $regex: '^' + (mode() === 'test' ? 'test' : 'live') + '-' },
});

// An unpaid checkout stays "awaiting payment" for an hour, then counts as not paid
export function cardStatus(p: Pick<IPurchase, 'status' | 'amount' | 'refunded' | 'createdAt'>, now: number): PayStatus {
    if (p.status === 'PAID') return (p.refunded ?? 0) >= p.amount ? 'refunded' : 'paid';
    if (p.status === 'CREATED' && now - +new Date(p.createdAt) < HOUR) return 'pending';
    return 'failed';
}
export function spotStatus(p: Pick<Payment, 'status' | 'amount' | 'refunded' | 'until'>, now: number): PayStatus {
    const full = (p.refunded ?? 0) >= p.amount;
    if (p.status === 'refunded' || ((p.status === 'captured' || p.status === 'review') && full)) return 'refunded';
    if (p.status === 'captured') return 'paid';
    if (p.status === 'review') return 'review';
    return p.until > now ? 'pending' : 'failed';
}

type Status = (typeof payStatuses)[number];
const notFull = { $expr: { $lt: [{ $ifNull: ['$refunded', 0] }, '$amount'] } };
function cardFilter(status: Status, now: number): QueryFilter<IPurchase> | null {
    const hourAgo = new Date(now - HOUR);
    if (status === 'paid') return { status: 'PAID', ...notFull };
    if (status === 'refunded') return { refunded: { $gt: 0 } };
    if (status === 'pending') return { status: 'CREATED', createdAt: { $gte: hourAgo } };
    if (status === 'failed') return { $or: [{ status: 'FAILED' }, { status: 'CREATED', createdAt: { $lt: hourAgo } }] };
    if (status === 'review') return null;
    return {};
}
function spotFilter(status: Status, now: number): QueryFilter<Payment> | null {
    const open: Payment['status'][] = ['creating', 'ready'];
    if (status === 'paid') return { status: 'captured', ...notFull };
    if (status === 'refunded') return { $or: [{ refunded: { $gt: 0 } }, { status: 'refunded' }] };
    if (status === 'pending') return { status: { $in: open }, until: { $gt: now } };
    if (status === 'failed') return { status: { $in: open }, until: { $lte: now } };
    if (status === 'review') return { status: 'review', ...notFull };
    return {};
}

// One search box: matches an email, name, user id, card handle, Razorpay order or payment id, or purchase id
async function searchFilters(raw: string) {
    const q = raw.trim().slice(0, 100);
    if (!q) return { card: {}, spot: {} };
    const rx = new RegExp(escape(q), 'i');
    const handle = new RegExp(escape(q.replace(/^@/, '')), 'i');
    const [people, bids] = await Promise.all([
        User.find({ $or: [{ _id: q }, { email: rx }, { name: rx }] })
            .select('_id')
            .limit(200)
            .lean<Pick<IUser, '_id'>[]>(),
        Rounds.aggregate<{ id: string }>([
            { $match: { 'bids.handle': handle } },
            { $unwind: '$bids' },
            { $match: { 'bids.handle': handle } },
            { $project: { _id: 0, id: '$bids.id' } },
            { $limit: 500 },
        ]),
    ]);
    const uids = [q, ...people.map((u) => u._id)];
    return {
        card: {
            $or: [
                { userId: { $in: uids } },
                { email: rx },
                { 'config.usernames': handle },
                { razorpayOrderId: q },
                { razorpayPaymentId: q },
                ...(/^[0-9a-f]{24}$/i.test(q) ? [{ _id: q }] : []),
            ],
        } as QueryFilter<IPurchase>,
        spot: {
            $or: [
                { user: { $in: uids } },
                { contact: rx },
                { order: q },
                { capture: q },
                { _id: { $in: [q, ...bids.map((b) => b.id)] } },
            ],
        } as QueryFilter<Payment>,
    };
}

function all<T>(...parts: (QueryFilter<T> | null | undefined)[]): QueryFilter<T> {
    const and = parts.filter((p): p is QueryFilter<T> => !!p && Object.keys(p).length > 0);
    return (and.length ? { $and: and } : {}) as QueryFilter<T>;
}

const platformName = (p?: string) => (p === 'leetcode' ? 'LeetCode' : p === 'github' ? 'GitHub' : p || '');

function cardRow(p: IPurchase, now: number): PaymentRow {
    const c = p.config ?? ({} as IPurchase['config']);
    const handles = (c.usernames ?? []).map((u) => '@' + u).join(' vs ');
    return {
        id: String(p._id),
        type: 'card',
        at: +new Date(p.createdAt),
        user: p.userId,
        email: p.email,
        item: p.kind === 'battle' ? 'Battle card' : 'Recap card',
        detail: [platformName(c.platform), c.year].filter(Boolean).join(' ') + (handles ? ': ' + handles : ''),
        amount: p.amount,
        refunded: p.refunded ?? 0,
        status: cardStatus(p, now),
        via: p.paidVia ?? 'razorpay',
        order: p.razorpayOrderId,
        payment: p.razorpayPaymentId,
        downloads: p.downloads ?? 0,
    };
}

export async function payments(
    o: { type?: (typeof payTypes)[number]; status?: Status; q?: string; before?: number; limit?: number },
    now = Date.now(),
): Promise<Page<PaymentRow>> {
    const limit = clamp(o.limit ?? 50, 1, 5000);
    const type = o.type ?? 'all';
    const status = o.status ?? 'all';
    const search = await searchFilters(o.q ?? '');
    const cf = type === 'spotlight' ? null : cardFilter(status, now);
    const sf = type === 'card' ? null : spotFilter(status, now);
    const [cards, spots] = await Promise.all([
        cf
            ? Purchase.find(all<IPurchase>(cf, search.card, o.before ? { createdAt: { $lt: new Date(o.before) } } : null))
                  .sort({ createdAt: -1 })
                  .limit(limit)
                  .select('-stats')
                  .lean<IPurchase[]>()
            : [],
        sf
            ? Payments.find(all<Payment>(sf, search.spot, o.before ? { updated: { $lt: o.before } } : null))
                  .sort({ updated: -1 })
                  .limit(limit)
                  .lean<Payment[]>()
            : [],
    ]);

    // Who and what each Spotlight payment was for
    const roundIds = [...new Set(spots.map((p) => p.round))];
    const bidIds = spots.map((p) => p._id);
    const rounds = roundIds.length
        ? await Rounds.aggregate<{ _id: string; start: number; bids: { id: string; handle?: string }[] }>([
              { $match: { _id: { $in: roundIds } } },
              {
                  $project: {
                      start: 1,
                      bids: {
                          $map: {
                              input: { $filter: { input: '$bids', cond: { $in: ['$$this.id', bidIds] } } },
                              in: { id: '$$this.id', handle: '$$this.handle' },
                          },
                      },
                  },
              },
          ])
        : [];
    const byRound = new Map(rounds.map((r) => [r._id, r]));

    const rows: PaymentRow[] = [
        ...cards.map((p) => cardRow(p, now)),
        ...spots.map((p): PaymentRow => {
            const r = byRound.get(p.round);
            const handle = r?.bids.find((b) => b.id === p._id)?.handle;
            return {
                id: p._id,
                type: 'spotlight',
                at: p.updated,
                user: p.user,
                email: p.contact,
                item: 'Spotlight placement',
                detail: (r ? 'Round at ' + stamp(r.start) : 'Round ' + p.round) + (handle ? ': @' + handle : ''),
                amount: p.amount,
                refunded: p.refunded ?? 0,
                status: spotStatus(p, now),
                via: 'razorpay',
                order: p.order,
                payment: p.capture,
            };
        }),
    ]
        .sort((a, b) => b.at - a.at)
        .slice(0, limit);

    const people = await User.find({ _id: { $in: [...new Set(rows.map((r) => r.user))] } })
        .select('email name')
        .lean<Pick<IUser, '_id' | 'email' | 'name'>[]>();
    const byUser = new Map(people.map((u) => [u._id, u]));
    for (const r of rows) {
        const u = byUser.get(r.user);
        r.email ??= u?.email;
        r.name = u?.name;
    }
    if (limit <= 100) await annotate(rows, now);
    return { rows, next: rows.length === limit ? rows[rows.length - 1].at : null };
}

type RzpPayment = { id: string; order_id?: string; status: string; method?: string; amount_refunded?: number };
const rzpCache = new Map<string, { at: number; items: RzpPayment[] }>();
async function razorpayWindow(from: number, to: number): Promise<RzpPayment[]> {
    const rzp = getRazorpay();
    if (!rzp) return [];
    const key = Math.floor(from / MIN) + ':' + Math.floor(to / MIN);
    const hit = rzpCache.get(key);
    if (hit && Date.now() - hit.at < 30_000) return hit.items; // overview and payments often ask together
    const res = await rzp.payments.all({ from: Math.floor(from / 1000), to: Math.ceil(to / 1000), count: 100 });
    const items = ((res as { items?: RzpPayment[] }).items ?? []) as RzpPayment[];
    if (rzpCache.size > 50) rzpCache.clear();
    rzpCache.set(key, { at: Date.now(), items });
    return items;
}

// Adds the payment method and refunds from Razorpay, and fixes any payment our records missed
async function annotate(rows: PaymentRow[], now: number) {
    const ours = rows.filter((r) => r.via === 'razorpay' && (r.order || r.payment));
    if (!ours.length) return;
    const times = ours.map((r) => r.at);
    let items: RzpPayment[];
    try {
        items = await razorpayWindow(Math.min(...times) - 10 * MIN, Math.min(now, Math.max(...times) + 6 * HOUR));
    } catch (e) {
        console.error('[admin] Razorpay lookup failed', e);
        return;
    }
    const settled = (s: string) => s === 'captured' || s === 'refunded';
    const byId = new Map(items.map((i) => [i.id, i]));
    const byOrder = new Map<string, RzpPayment>();
    for (const i of items)
        if (i.order_id && (settled(i.status) || !byOrder.has(i.order_id))) byOrder.set(i.order_id, i);
    for (const r of ours) {
        const i = (r.payment && byId.get(r.payment)) || (r.order && byOrder.get(r.order)) || undefined;
        if (!i) continue;
        r.method = i.method;
        try {
            if (settled(i.status) && (r.status === 'pending' || r.status === 'failed') && r.order) {
                if (r.type === 'card') {
                    if (await markPaid({ razorpayOrderId: r.order }, i.id)) r.status = 'paid';
                } else {
                    await reconcileSpotlight(r.order);
                    const p = await Payments.findById(r.id).lean<Payment>();
                    if (p) r.status = spotStatus(p, now);
                }
                r.payment ??= i.id;
            }
            const refunded = i.amount_refunded ?? 0;
            if (refunded > r.refunded) {
                await recordRefund(i.id, refunded);
                r.refunded = refunded;
                if (refunded >= r.amount) r.status = 'refunded';
            }
        } catch (e) {
            console.error('[admin] could not update payment', r.id, e);
        }
    }
}

export async function users(o: { q?: string; paying?: boolean; before?: number; limit?: number }): Promise<Page<UserRow>> {
    const limit = clamp(o.limit ?? 50, 1, 500);
    const and: QueryFilter<IUser>[] = [];
    const q = o.q?.trim().slice(0, 100);
    if (q) {
        const rx = new RegExp(escape(q), 'i');
        and.push({ $or: [{ _id: q }, { email: rx }, { name: rx }] });
    }
    if (o.paying) {
        const [a, b] = await Promise.all([Purchase.distinct('userId', cardPaid), Payments.distinct('user', spotPaid())]);
        and.push({ _id: { $in: [...new Set([...a, ...b].map(String))] } });
    }
    if (o.before) and.push({ lastSeen: { $lt: new Date(o.before) } });
    const list = await User.find(and.length ? { $and: and } : {})
        .sort({ lastSeen: -1 })
        .limit(limit)
        .lean<IUser[]>();
    const ids = list.map((u) => u._id);
    const [cards, spots, bids] = await Promise.all([
        Purchase.aggregate<{ _id: string; cards: number; spent: number }>([
            { $match: { userId: { $in: ids }, status: 'PAID' } },
            {
                $group: {
                    _id: '$userId',
                    cards: { $sum: 1 },
                    spent: {
                        $sum: {
                            $cond: [
                                { $eq: ['$paidVia', 'razorpay'] },
                                { $subtract: ['$amount', { $ifNull: ['$refunded', 0] }] },
                                0,
                            ],
                        },
                    },
                },
            },
        ]),
        Payments.aggregate<{ _id: string; spent: number }>([
            { $match: { user: { $in: ids }, ...spotPaid() } },
            { $group: { _id: '$user', spent: { $sum: { $subtract: ['$amount', { $ifNull: ['$refunded', 0] }] } } } },
        ]),
        Rounds.aggregate<{ _id: string; bids: number }>([
            { $match: { 'bids.user': { $in: ids } } },
            { $unwind: '$bids' },
            { $match: { 'bids.user': { $in: ids } } },
            { $group: { _id: '$bids.user', bids: { $sum: 1 } } },
        ]),
    ]);
    const c = new Map(cards.map((x) => [x._id, x]));
    const s = new Map(spots.map((x) => [x._id, x.spent]));
    const b = new Map(bids.map((x) => [x._id, x.bids]));
    const rows = list.map(
        (u): UserRow => ({
            id: u._id,
            email: u.email,
            name: u.name,
            photo: u.photo,
            providers: u.providers ?? [],
            created: u.created ? +new Date(u.created) : undefined,
            firstSeen: +new Date(u.firstSeen),
            lastSeen: +new Date(u.lastSeen),
            visits: u.visits ?? 0,
            cards: c.get(u._id)?.cards ?? 0,
            bids: b.get(u._id) ?? 0,
            spent: (c.get(u._id)?.spent ?? 0) + (s.get(u._id) ?? 0),
        }),
    );
    return { rows, next: rows.length === limit ? rows[rows.length - 1].lastSeen : null };
}

type Totals = Money & { _id: string | null };
const totals = { gross: { $sum: '$amount' }, refunded: { $sum: { $ifNull: ['$refunded', 0] } }, count: { $sum: 1 } };
const byDay = (first: number): PipelineStage[] => [
    {
        $facet: {
            all: [{ $group: { _id: null, ...totals } }],
            days: [
                { $match: { t: { $gte: new Date(first) } } },
                { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$t', timezone: ZONE } }, ...totals } },
            ],
        },
    },
];
const none: Money = { gross: 0, refunded: 0, count: 0 };
const add = (a: Money, b?: Money): Money => ({
    gross: a.gross + (b?.gross ?? 0),
    refunded: a.refunded + (b?.refunded ?? 0),
    count: a.count + (b?.count ?? 0),
});

export async function overview(now = Date.now()): Promise<Overview> {
    const today = startOfDay(now);
    const first = today - 29 * DAY;
    const keys = Array.from({ length: 30 }, (_, i) => dayKey(first + i * DAY));
    const [[cardAgg], [spotAgg], total, joined, active, payersA, payersB, sold, downloads, pending, subscribers, round] =
        await Promise.all([
            Purchase.aggregate<{ all: Totals[]; days: Totals[] }>([
                { $match: cardPaid },
                { $addFields: { t: { $ifNull: ['$paidAt', '$createdAt'] } } },
                ...byDay(first),
            ]),
            Payments.aggregate<{ all: Totals[]; days: Totals[] }>([
                { $match: spotPaid() },
                { $addFields: { t: { $toDate: '$updated' } } },
                ...byDay(first),
            ]),
            User.countDocuments(),
            User.countDocuments({ firstSeen: { $gte: new Date(today) } }),
            User.countDocuments({ lastSeen: { $gte: new Date(now - 7 * DAY) } }),
            Purchase.distinct('userId', cardPaid),
            Payments.distinct('user', spotPaid()),
            Purchase.countDocuments({ status: 'PAID' }),
            Purchase.aggregate<{ n: number }>([
                { $match: { status: 'PAID' } },
                { $group: { _id: null, n: { $sum: { $ifNull: ['$downloads', 0] } } } },
            ]),
            Purchase.countDocuments({ status: 'CREATED', createdAt: { $gte: new Date(now - HOUR) } }),
            Alerts.countDocuments({ rounds: true }),
            current().then(
                ({ r }) => r,
                () => null,
            ),
        ]);
    const days = new Map<string, { cards: Money; spot: Money }>();
    for (const d of cardAgg?.days ?? []) days.set(d._id!, { cards: d, spot: none });
    for (const d of spotAgg?.days ?? []) days.set(d._id!, { cards: days.get(d._id!)?.cards ?? none, spot: d });
    const since = (from: number) =>
        keys
            .filter((k) => k >= dayKey(from))
            .reduce((m, k) => add(add(m, days.get(k)?.cards), days.get(k)?.spot), none);
    const daily: Day[] = keys.map((day) => {
        const d = days.get(day);
        return {
            day,
            cards: (d?.cards.gross ?? 0) - (d?.cards.refunded ?? 0),
            spotlight: (d?.spot.gross ?? 0) - (d?.spot.refunded ?? 0),
        };
    });
    const [latest, newest] = await Promise.all([payments({ limit: 8 }, now), users({ limit: 8 })]);
    const key = razorpayKeys()?.keyId ?? '';
    const spotlightMode = mode();
    return {
        now,
        live: key.startsWith('rzp_live_'),
        money: {
            today: since(today),
            week: since(today - 6 * DAY),
            month: since(first),
            all: add(add(none, cardAgg?.all[0]), spotAgg?.all[0]),
        },
        daily,
        users: { total, today: joined, week: active, paying: new Set([...payersA, ...payersB].map(String)).size },
        cards: { sold, downloads: downloads[0]?.n ?? 0, pending },
        spotlight: { bids: round?.bids.length ?? 0, closes: round?.close ?? null, subscribers, mode: spotlightMode },
        latest: latest.rows,
        newest: newest.rows,
        checks: checks(key, spotlightMode),
    };
}

// Which services are set up on this server. Reports only yes or no, never a secret.
function checks(key: string, spotlightMode: string): Check[] {
    const has = (...names: string[]) => names.every((n) => !!process.env[n]?.trim());
    const webhook = has('RAZORPAY_WEBHOOK_SECRET');
    const push = has('VAPID_PUBLIC_KEY', 'VAPID_PRIVATE_KEY');
    const mail = has('RESEND_API_KEY', 'EMAIL_FROM');
    const github = has('GITHUB_TOKEN');
    return [
        {
            label: 'Razorpay',
            ok: key.startsWith('rzp_live_'),
            note: key.startsWith('rzp_live_') ? 'Live keys. Payments are real.' : key ? 'Test keys. No real money moves.' : 'Keys missing.',
        },
        {
            label: 'Payment webhook',
            ok: webhook,
            note: webhook ? 'Secret set.' : 'RAZORPAY_WEBHOOK_SECRET is missing.',
        },
        {
            label: 'Spotlight',
            ok: spotlightMode !== 'off',
            note: spotlightMode === 'live' ? 'Live.' : spotlightMode === 'test' ? 'Test mode.' : 'Off.',
        },
        { label: 'Browser alerts', ok: push, note: push ? 'Push keys set.' : 'Push keys missing.' },
        {
            label: 'Email alerts',
            ok: mail,
            note: mail ? 'Resend connected.' : 'Add RESEND_API_KEY to send outbid and winner emails.',
        },
        {
            label: 'GitHub stats',
            ok: github,
            note: github ? 'Token set.' : 'GITHUB_TOKEN missing. GitHub cards will fail.',
        },
    ];
}

// Spreadsheet export. Cells that start like a formula are prefixed so Excel shows them as text.
export function toCsv(rows: PaymentRow[]) {
    const head = [
        'Date (IST)',
        'Type',
        'Status',
        'Amount (INR)',
        'Refunded (INR)',
        'Email',
        'Name',
        'User id',
        'Item',
        'Detail',
        'Razorpay order',
        'Razorpay payment',
        'Method',
        'Downloads',
    ];
    const cell = (v: unknown) => {
        let s = v === undefined || v === null ? '' : String(v);
        if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
        return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    };
    const lines = rows.map((r) => [
        new Date(r.at + IST).toISOString().replace('T', ' ').slice(0, 16),
        r.type === 'card' ? 'Card' : 'Spotlight',
        statusLabel[r.status],
        (r.amount / 100).toFixed(2),
        (r.refunded / 100).toFixed(2),
        r.email,
        r.name,
        r.user,
        r.item,
        r.detail,
        r.order,
        r.payment,
        r.method,
        r.downloads,
    ]);
    return '﻿' + [head, ...lines].map((l) => l.map(cell).join(',')).join('\r\n');
}
