import { randomUUID } from 'node:crypto';
import { DAY, MIN, defaults, type Round, type Settings, type Entry, type Mode, type Slot } from './types';

export class Rule extends Error {}
export function schedule(now: number, cfg: Settings = defaults, mode: Mode = 'off', offset = 330): Round {
    const start = (Math.floor((now + offset * MIN) / DAY) + 1) * DAY - offset * MIN;
    const close = start - cfg.lead * MIN;
    return {
        _id: mode + '-' + start,
        mode,
        start,
        end: start + DAY,
        open: Math.max(start - DAY, close - cfg.duration * 60 * MIN),
        close,
        closed: false,
        window: cfg.window * MIN,
        rev: 0,
        slots: cfg.opening.map((opening, i) => ({ position: i + 1, opening, step: cfg.steps[i], offers: [] })),
        bids: [],
        notifications: [],
        audit: [],
    };
}
export function ranked(r: Round, slot: Slot) {
    // Stable sort preserves database acceptance order for ties. One invitation per account.
    const seen = new Set<string>();
    return r.bids
        .filter((b) => b.position === slot.position)
        .sort((a, b) => b.amount - a.amount)
        .filter((b) => {
            if (seen.has(b.user)) return false;
            seen.add(b.user);
            return true;
        });
}
export function accept(r: Round, entry: Omit<Entry, 'at' | 'id'>, now: number) {
    const slot = r.slots[entry.position - 1];
    if (!slot || r.closed || now < r.open || now >= r.close || r.mode === 'off') throw new Rule('Bidding is closed.');
    if (r.bids.length >= 10000) throw new Rule('This round has reached its safety limit.');
    const high = ranked(r, slot)[0];
    if (r.bids.some((b) => b.user === entry.user && b.position !== entry.position))
        throw new Rule('Your bids must stay on one position this round.');
    if (high?.user === entry.user) throw new Rule('You already lead this position.');
    if (
        !Number.isSafeInteger(entry.amount) ||
        entry.amount < (high ? high.amount + slot.step : slot.opening) ||
        entry.amount > 10000000
    )
        throw new Rule('Check the latest minimum. The maximum is ₹1,00,000.');
    const bid = { ...entry, at: now, id: randomUUID() };
    r.bids.push(bid);
    if (high) r.notifications.push({ user: high.user, at: now, text: 'You were outbid for #' + slot.position + '.' });
    return bid;
}
export function invite(r: Round, now: number) {
    if (now < r.close || r.closed) return false;
    let changed = false,
        done = true;
    for (const slot of r.slots) {
        if (slot.award || slot.hidden) continue;
        const last = slot.offers.at(-1);
        if (last && last.until > now) {
            done = false;
            continue;
        }
        if (now + r.window > r.start) continue;
        const next = ranked(r, slot)[slot.offers.length];
        if (!next) continue;
        slot.offers.push({ bid: next.id, opened: now, until: now + r.window });
        r.notifications.push({
            user: next.user,
            at: now,
            text: 'You have a checkout offer for #' + slot.position + '. Pay within ' + r.window / MIN + ' minutes.',
        });
        changed = true;
        done = false;
    }
    r.closed = done;
    return changed || done;
}
export function candidate(r: Round, bid: string, now: number) {
    const entry = r.bids.find((b) => b.id === bid);
    if (!entry) return null;
    const slot = r.slots[entry.position - 1],
        offer = slot.offers.at(-1);
    return !slot.award && !slot.hidden && offer?.bid === bid && now >= offer.opened && now < offer.until && now < r.start
        ? { entry, slot, offer }
        : null;
}
export function award(r: Round, bid: string, payment: string, now: number) {
    const current = candidate(r, bid, now);
    if (!current) return false;
    current.slot.award = { bid, payment, at: now };
    r.notifications.push({
        at: now,
        user: current.entry.user,
        text: 'Payment confirmed for #' + current.slot.position + '. Your placement is booked.',
    });
    return true;
}
