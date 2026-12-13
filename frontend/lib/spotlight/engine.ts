import { randomUUID } from 'node:crypto';
import { MIN, defaults, money, type Round, type Settings, type Entry, type Mode } from './types';

// Pure round rules. Every function works on one round document and never touches the database.

export class Rule extends Error {}

// The round taking bids at `now`. Boundaries line up with the local clock (offset in minutes),
// so a 60-minute period starts rounds on the hour and a 20-minute one at :00, :20 and :40.
export function schedule(now: number, cfg: Settings = defaults, mode: Mode = 'off', offset = 330): Round {
    const period = cfg.period * MIN,
        shift = offset * MIN;
    const open = Math.floor((now + shift) / period) * period - shift;
    const close = open + period;
    return {
        _id: mode + '-' + close,
        mode,
        open,
        close,
        start: close,
        end: close + period,
        window: cfg.window * MIN,
        spots: cfg.spots,
        minimum: cfg.minimum,
        step: cfg.step,
        ...(cfg.prize?.title ? { prize: { title: cfg.prize.title, minimum: cfg.prize.minimum } } : {}),
        rev: 0,
        closed: false,
        bids: [],
        offers: [],
        awards: [],
        hidden: [],
        notifications: [],
        audit: [],
    };
}

// Each bidder's best bid, highest first. Equal bids keep the order they arrived in.
export function ranked(r: Round): Entry[] {
    const best = new Map<string, Entry>();
    for (const b of r.bids) {
        const seen = best.get(b.user);
        if (!seen || b.amount > seen.amount) best.set(b.user, b);
    }
    return [...best.values()].filter((b) => !r.hidden.includes(b.id)).sort((a, b) => b.amount - a.amount || a.at - b.at);
}

// Paid winners, highest bid first: their order is their spot
export function standings(r: Round) {
    return r.awards
        .map((a) => ({ award: a, entry: r.bids.find((b) => b.id === a.bid)! }))
        .filter((w) => w.entry && !r.hidden.includes(w.entry.id))
        .sort((a, b) => b.entry.amount - a.entry.amount || a.entry.at - b.entry.at);
}

// The amount that gets a new bidder into the winning group right now
export function cutoff(r: Round) {
    const nth = ranked(r)[r.spots - 1];
    return nth ? Math.max(r.minimum, nth.amount + 100) : r.minimum;
}

export function accept(r: Round, entry: Omit<Entry, 'at' | 'id'>, now: number) {
    if (r.closed || now < r.open || now >= r.close || r.mode === 'off') throw new Rule('Bidding for this round is closed.');
    if (r.bids.length >= 10000) throw new Rule('This round has reached its safety limit.');
    if (!Number.isSafeInteger(entry.amount) || entry.amount % 100 || entry.amount < r.minimum || entry.amount > 10000000)
        throw new Rule(`Bid in whole rupees from ${money(r.minimum)} to ₹1,00,000.`);
    const before = ranked(r);
    const own = before.find((b) => b.user === entry.user);
    if (own && entry.amount < own.amount + r.step) throw new Rule(`Raise your bid by at least ${money(r.step)}.`);
    const bid: Entry = { ...entry, at: now, id: randomUUID() };
    r.bids.push(bid);
    // Tell anyone this bid pushed out of the winning group
    const after = new Set(
        ranked(r)
            .slice(0, r.spots)
            .map((b) => b.user),
    );
    for (const b of before.slice(0, r.spots))
        if (!after.has(b.user))
            r.notifications.push({
                user: b.user,
                at: now,
                kind: 'outbid',
                text: `You dropped out of the top ${r.spots} in Spotlight. Raise your bid before the round closes.`,
                sent: false,
            });
    return bid;
}

// After closing: ask the highest bidders to pay. A spot whose winner does not pay in time goes to the next bidder,
// as long as at least half the featured time is left. Returns true when the round changed.
export function invite(r: Round, now: number) {
    if (now < r.close || r.closed) return false;
    const paid = new Set(r.awards.map((a) => a.bid));
    const waiting = r.offers.filter((o) => o.until > now && !paid.has(o.bid)).length;
    const offered = new Set(r.offers.map((o) => o.bid));
    const queue = ranked(r).filter((b) => !offered.has(b.id));
    const lastCall = r.start + (r.end - r.start) / 2;
    let free = r.spots - paid.size - waiting,
        changed = false;
    while (free > 0 && queue.length && now + r.window <= lastCall) {
        const next = queue.shift()!;
        r.offers.push({ bid: next.id, opened: now, until: now + r.window });
        r.notifications.push({
            user: next.user,
            at: now,
            kind: 'offer',
            text: `You won a Spotlight spot. Pay ${money(next.amount)} within ${r.window / MIN} minutes in My bids.`,
            sent: false,
        });
        free--;
        changed = true;
    }
    const open = r.offers.some((o) => o.until > now && !paid.has(o.bid));
    if (!open && (paid.size >= r.spots || !queue.length || now + r.window > lastCall)) {
        r.closed = true;
        const top = prizeWinner(r);
        if (top)
            r.notifications.push({
                user: top.user,
                at: now,
                kind: 'prize',
                text: `You finished #1 in Spotlight and won ${r.prize!.title}. We will email you about delivery.`,
                sent: false,
            });
        return true;
    }
    return changed;
}

// "New round" alerts go out a few times a day and never at night: only between 9 AM and 10 PM local time,
// and at least `gapHours` after the last round that was announced. `hour` is the local hour the round opens.
export function announce(open: number, hour: number, last: number | undefined, gapHours: number) {
    if (hour < 9 || hour >= 22) return false;
    return last === undefined || open - last >= gapHours * 60 * MIN;
}

// An open payment offer for this bid
export function candidate(r: Round, bid: string, now: number) {
    const entry = r.bids.find((b) => b.id === bid);
    const offer = r.offers.find((o) => o.bid === bid);
    if (!entry || !offer || r.hidden.includes(bid) || r.awards.some((a) => a.bid === bid)) return null;
    return now >= offer.opened && now < offer.until && now < r.end ? { entry, offer } : null;
}

export function award(r: Round, bid: string, payment: string, now: number) {
    const current = candidate(r, bid, now);
    if (!current) return false;
    r.awards.push({ bid, payment, at: now });
    r.notifications.push({
        user: current.entry.user,
        at: now,
        kind: 'paid',
        text: 'Payment received. Your card is now featured in DevRecap Spotlight.',
        sent: false,
    });
    return true;
}

// #1 of a settled round, if their bid reached the prize minimum
export function prizeWinner(r: Round) {
    if (!r.prize?.title || !r.closed) return undefined;
    const top = standings(r)[0]?.entry;
    return top && top.amount >= r.prize.minimum ? top : undefined;
}
