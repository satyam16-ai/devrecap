import 'server-only';
import { createHash } from 'node:crypto';
import { TrafficCount, TrafficSeen, type TrafficKind } from '@/models/Traffic';
import { dayKey, type Tally, type Traffic, type TrafficDay, type TrafficRange, type Visits } from '@/lib/admin/types';

// Counts visits on our own server, so ad blockers that hide visitors from Google Analytics do not hide them here.
// A visitor is a salted hash of IP address and browser that changes every day: counted once per day, never stored raw.

const MIN = 60_000;
const DAY = 24 * 60 * MIN;
const ONLINE = 5 * MIN;

const routes: Record<string, string> = {
    '': 'Home',
    create: 'Create',
    battle: 'Battle',
    leaderboard: 'Leaderboard',
    u: 'Shared cards',
    purchases: 'My cards',
    'my-bids': 'My bids',
    terms: 'Terms',
    'privacy-policy': 'Privacy',
    refund: 'Refunds',
    shipping: 'Delivery',
    contact: 'Contact',
};
// Pages are grouped by section, so shared card links do not each get their own row
export const pageGroup = (path: string) => routes[path.split(/[?#]/)[0].split('/')[1] ?? ''] ?? 'Other';

const sites: [RegExp, string][] = [
    [/^(t\.co|(.+\.)?x\.com|(.+\.)?twitter\.com)$/, 'X'],
    [/^(.+\.)?google(\.[a-z]{2,3}){1,2}$/, 'Google'],
    [/^(.+\.)?bing\.com$/, 'Bing'],
    [/^(.+\.)?duckduckgo\.com$/, 'DuckDuckGo'],
    [/^((.+\.)?linkedin\.com|lnkd\.in)$/, 'LinkedIn'],
    [/^(.+\.)?github\.com$/, 'GitHub'],
    [/^(.+\.)?reddit\.com$/, 'Reddit'],
    [/^(.+\.)?instagram\.com$/, 'Instagram'],
    [/^(.+\.)?(facebook\.com|fb\.com)$/, 'Facebook'],
    [/^(.+\.)?(youtube\.com|youtu\.be)$/, 'YouTube'],
    [/^(.+\.)?whatsapp\.(com|net)$/, 'WhatsApp'],
    [/^(t\.me|(.+\.)?telegram\.org)$/, 'Telegram'],
    [/^(.+\.)?discord\.(com|gg)$/, 'Discord'],
    [/^news\.ycombinator\.com$/, 'Hacker News'],
    [/^(.+\.)?leetcode\.(com|cn)$/, 'LeetCode'],
    [/^(.+\.)?chatgpt\.com$/, 'ChatGPT'],
];
// Short tags for links you share yourself, e.g. devrecap.site/?ref=x
const tags: Record<string, string> = {
    x: 'X',
    twitter: 'X',
    linkedin: 'LinkedIn',
    li: 'LinkedIn',
    instagram: 'Instagram',
    ig: 'Instagram',
    reddit: 'Reddit',
    whatsapp: 'WhatsApp',
    wa: 'WhatsApp',
    youtube: 'YouTube',
    yt: 'YouTube',
    github: 'GitHub',
    telegram: 'Telegram',
    discord: 'Discord',
    facebook: 'Facebook',
    fb: 'Facebook',
    google: 'Google',
    hn: 'Hacker News',
    leetcode: 'LeetCode',
};

export function sourceOf(referrer: string | undefined, tag: string | undefined, self: string) {
    const t = tag?.trim().toLowerCase();
    if (t) return tags[t] ?? (t.replace(/[^a-z0-9._-]/g, '').slice(0, 40) || 'Direct');
    let host = '';
    try {
        host = new URL(referrer ?? '').hostname.toLowerCase().replace(/^www\./, '');
    } catch {}
    if (!host || host === self) return 'Direct';
    return sites.find(([re]) => re.test(host))?.[1] ?? host.slice(0, 60);
}

export function deviceOf(ua: string) {
    if (/iPad|Tablet|PlayBook|Silk|Android(?!.*Mobile)/i.test(ua)) return 'Tablet';
    if (/Mobi|iPhone|iPod|Android|Opera Mini|IEMobile/i.test(ua)) return 'Mobile';
    return 'Desktop';
}

export const isBot = (ua: string) =>
    !ua || /bot|crawl|spider|slurp|headless|lighthouse|pagespeed|preview|curl|wget|python|axios|node-fetch|go-http/i.test(ua);

const pepper = () => process.env.TRAFFIC_SECRET?.trim() || process.env.SPOTLIGHT_JOB_SECRET?.trim() || 'devrecap';

export type Hit = { path: string; referrer?: string; tag?: string; ua: string; ip: string; self: string; now?: number };

export async function recordHit(h: Hit) {
    const now = h.now ?? Date.now();
    const day = dayKey(now);
    const visitor = createHash('sha256').update([pepper(), day, h.ip, h.ua].join('|')).digest('base64url').slice(0, 22);
    const seen = await TrafficSeen.updateOne(
        { _id: day + '|' + visitor },
        { $set: { last: new Date(now) }, $setOnInsert: { first: new Date(now) } },
        { upsert: true },
    );
    const fresh = seen.upsertedCount > 0;
    const bump = (kind: TrafficKind, key = '') => ({
        updateOne: {
            filter: { _id: [day, kind, key].join('|') },
            update: { $inc: { n: 1 }, $setOnInsert: { day, kind, key } },
            upsert: true,
        },
    });
    const ops = [bump('views'), bump('page', pageGroup(h.path))];
    // Where someone came from and their device are counted once per visitor per day
    if (fresh) ops.push(bump('visitors'), bump('source', sourceOf(h.referrer, h.tag, h.self)), bump('device', deviceOf(h.ua)));
    await TrafficCount.bulkWrite(ops, { ordered: false });
    return { fresh };
}

const top = (kind: TrafficKind, from: string, limit: number) =>
    TrafficCount.aggregate<{ _id: string; n: number }>([
        { $match: { kind, day: { $gte: from } } },
        { $group: { _id: '$key', n: { $sum: '$n' } } },
        { $sort: { n: -1, _id: 1 } },
        { $limit: limit },
    ]).then((rows): Tally[] => rows.map((r) => ({ key: r._id, n: r.n })));

export async function traffic(range: TrafficRange, now = Date.now()): Promise<Traffic> {
    // India has no daylight saving, so stepping back whole days always lands on the previous date
    const days = Array.from({ length: 30 }, (_, i) => dayKey(now - (29 - i) * DAY));
    const from = { today: days[29], week: days[23], month: days[0] }[range];
    const [totals, online, pages, sources, devices] = await Promise.all([
        TrafficCount.find({ kind: { $in: ['views', 'visitors'] }, day: { $gte: days[0] } }).lean(),
        TrafficSeen.countDocuments({ last: { $gte: new Date(now - ONLINE) } }),
        top('page', from, 10),
        top('source', from, 10),
        top('device', from, 3),
    ]);
    const daily: TrafficDay[] = days.map((day) => ({ day, visitors: 0, views: 0 }));
    const at = new Map(daily.map((d) => [d.day, d]));
    for (const c of totals) {
        const d = at.get(c.day);
        if (d) d[c.kind === 'views' ? 'views' : 'visitors'] += c.n;
    }
    const sum = (list: TrafficDay[]): Visits =>
        list.reduce((a, d) => ({ visitors: a.visitors + d.visitors, views: a.views + d.views }), { visitors: 0, views: 0 });
    return {
        now,
        online,
        today: sum(daily.slice(29)),
        week: sum(daily.slice(23)),
        month: sum(daily),
        daily,
        range,
        pages,
        sources,
        devices,
    };
}
