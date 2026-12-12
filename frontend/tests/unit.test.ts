import crypto from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { buildYearDays, computeStreaks, summarize } from '@/lib/stats/derive';
import { PALETTES, cardConfigSchema, defaultConfig, paletteById } from '@/lib/cards/catalog';
import { verifyPaymentSignature, verifyWebhookSignature, cleanKey } from '@/lib/payments/razorpay';
import { consistencyScore, heatLevel, pct, rankFor, safeText, smartBio } from '@/lib/cards/parts';
import type { RecapStats } from '@/lib/stats/types';
import { normalizeUsername } from '@/lib/cards/urls';

describe('stats derive', () => {
    it('builds every day of the year and flags future days', () => {
        const days = buildYearDays(2024, new Map(), new Date('2024-03-01T12:00:00Z'));
        expect(days).toHaveLength(366); // leap year
        expect(days[0].date).toBe('2024-01-01');
        expect(days.at(-1)!.date).toBe('2024-12-31');
        expect(days.find((d) => d.date === '2024-03-01')!.future).toBe(false);
        expect(days.find((d) => d.date === '2024-03-02')!.future).toBe(true);
    });

    it('computes longest and current streaks, counting from yesterday when today is empty', () => {
        const counts = new Map([
            ['2025-01-01', 1],
            ['2025-01-02', 2],
            ['2025-01-03', 1],
            ['2025-01-05', 4],
            ['2025-01-06', 1],
        ]);
        const days = buildYearDays(2025, counts, new Date('2025-01-07T10:00:00Z'));
        expect(computeStreaks(days)).toEqual({ longest: 3, current: 2 });
        const s = summarize(days);
        expect(s.total).toBe(9);
        expect(s.activeDays).toBe(5);
        expect(s.busiestDay).toEqual({ date: '2025-01-05', count: 4 });
        expect(s.busiestMonth).toEqual({ month: 0, count: 9 });
    });
});

describe('card config', () => {
    const base = defaultConfig({ usernames: ['octocat'], platform: 'github', year: 2025 });

    it('defaults sensibly and ignores undefined overrides', () => {
        const c = defaultConfig({ usernames: ['octocat'], platform: 'github', year: 2025, palette: undefined, template: undefined });
        expect(c.palette).toBe('midnight');
        expect(c.template).toBe('classic');
        expect(c.elite).toBe(true);
        expect(c.activity).toBe('heatmap');
        expect(cardConfigSchema.safeParse(c).success).toBe(true);
    });

    it('rejects unknown ids, mismatched kinds and long quotes', () => {
        expect(cardConfigSchema.safeParse({ ...base, palette: 'hotpink' }).success).toBe(false);
        expect(cardConfigSchema.safeParse({ ...base, template: 'versus' }).success).toBe(false);
        expect(cardConfigSchema.safeParse({ ...base, kind: 'battle', template: 'versus' }).success).toBe(false); // needs 2 users
        expect(cardConfigSchema.safeParse({ ...base, quote: 'x'.repeat(101) }).success).toBe(false);
        expect(cardConfigSchema.safeParse({ ...base, uploadId: '../../etc/passwd' }).success).toBe(false);
        expect(cardConfigSchema.safeParse({ ...base, extra: 'ignored' }).success).toBe(true); // unknown keys are stripped
    });

    it('accepts palette ids from the first v3 build', () => {
        expect(cardConfigSchema.parse({ ...base, palette: 'ember' }).palette).toBe('sunset');
        expect(defaultConfig({ usernames: ['a'], platform: 'github', year: 2025, palette: 'carbon' }).palette).toBe('noir');
        expect(paletteById('moss').id).toBe('forest');
    });

    it('fills new options for configs saved before they existed', () => {
        const old: Record<string, unknown> = { ...base };
        delete old.elite;
        delete old.activity;
        const r = cardConfigSchema.parse({ ...old, show: { avatar: true, heatmap: true, stats: true, breakdown: true, badges: true, qr: true } });
        expect(r.elite).toBe(false);
        expect(r.activity).toBe('heatmap');
        expect(r.show.bio).toBe(true);
        expect(cardConfigSchema.safeParse({ ...base, activity: 'pie' }).success).toBe(false);
    });

    it('gives every theme a full heat ramp and a battle pair', () => {
        expect(new Set(PALETTES.map((p) => p.id)).size).toBe(PALETTES.length);
        for (const p of PALETTES) {
            expect(p.heat).toHaveLength(4);
            expect(p.vs).toHaveLength(2);
            for (const c of [...p.heat, ...p.vs, p.accent, p.text, ...p.bg]) expect(c).toMatch(/^#[0-9A-F]{6}$/i);
        }
    });

    it('cleans control characters out of the quote', () => {
        const r = cardConfigSchema.parse({ ...base, quote: 'hello\u0000\n  world' });
        expect(r.quote).toBe('hello world');
    });
});

describe('render helpers', () => {
    it('maps counts onto 5 heat levels', () => {
        const t: [number, number, number] = [1, 3, 6];
        expect([0, 1, 2, 3, 5, 6, 7].map((c) => heatLevel(c, t))).toEqual([0, 1, 2, 2, 3, 3, 4]);
    });
    it('formats tiny shares and strips glyphs the card fonts lack', () => {
        expect(pct(0.004)).toBe('<1%');
        expect(pct(0.256)).toBe('26%');
        expect(safeText('Dan 😀 Abramov 中文')).toBe('Dan Abramov');
    });
    it('normalizes pasted profile URLs and @handles', () => {
        expect(normalizeUsername('https://github.com/torvalds?tab=repositories', 'github')).toBe('torvalds');
        expect(normalizeUsername('@gaearon', 'github')).toBe('gaearon');
        expect(normalizeUsername('https://leetcode.com/u/lee215/', 'leetcode')).toBe('lee215');
    });
});

describe('razorpay signatures', () => {
    const secret = 'test_secret_123';
    const sign = (data: string, key = secret) => crypto.createHmac('sha256', key).update(data).digest('hex');

    it('accepts a valid checkout signature and rejects forgeries', () => {
        const good = sign('order_1|pay_1');
        expect(verifyPaymentSignature('order_1', 'pay_1', good, secret)).toBe(true);
        expect(verifyPaymentSignature('order_1', 'pay_2', good, secret)).toBe(false);
        expect(verifyPaymentSignature('order_1', 'pay_1', sign('order_1|pay_1', 'wrong'), secret)).toBe(false);
        expect(verifyPaymentSignature('order_1', 'pay_1', 'short', secret)).toBe(false);
        expect(verifyPaymentSignature('order_1', 'pay_1', undefined, secret)).toBe(false);
        expect(verifyPaymentSignature('order_1', 'pay_1', good, '')).toBe(false);
    });

    it('verifies webhook bodies byte for byte', () => {
        const body = '{"event":"order.paid"}';
        expect(verifyWebhookSignature(body, sign(body), secret)).toBe(true);
        expect(verifyWebhookSignature(body + ' ', sign(body), secret)).toBe(false);
        expect(verifyWebhookSignature(body, sign(body), '')).toBe(false);
    });

    it('cleans keys pasted with quotes or whitespace', () => {
        expect(cleanKey(' "rzp_test_ABC123"\n')).toBe('rzp_test_ABC123');
    });
});

describe('classic card stats', () => {
    const days = buildYearDays(2025, new Map([['2025-01-01', 3], ['2025-01-02', 1], ['2025-01-04', 2]]), new Date('2025-01-04T12:00:00Z'));
    const stats = { platform: 'github', days, activeDays: 3, total: 6, breakdown: [{ label: 'TypeScript', color: '#000000', value: 1, share: 1 }] } as unknown as RecapStats;

    it('scores consistency over the days so far', () => {
        expect(consistencyScore(stats)).toBe(75); // 3 of 4 days
    });

    it('maps consistency to a rank', () => {
        expect(rankFor(10)).toBe('Bronze');
        expect(rankFor(30)).toBe('Silver');
        expect(rankFor(60)).toBe('Gold');
        expect(rankFor(80)).toBe('Platinum');
        expect(rankFor(90)).toBe('Diamond');
    });

    it('writes a smart bio from the top language', () => {
        expect(smartBio(stats, 75)).toBe('A TypeScript enthusiast with unstoppable momentum.');
        expect(smartBio({ ...stats, breakdown: [{ ...stats.breakdown[0], label: 'Elixir' }] }, 10)).toBe('An Elixir enthusiast building cool things.');
        expect(smartBio({ ...stats, platform: 'leetcode' }, 60)).toBe('A problem solver with unstoppable momentum.');
    });
});
