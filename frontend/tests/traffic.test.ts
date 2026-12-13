import { describe, it, vi, beforeAll, afterAll, afterEach, expect } from 'vitest';
import mongoose from 'mongoose';
import { isolatedDatabase } from './testdb';
import { TrafficCount, TrafficSeen } from '@/models/Traffic';
import { deviceOf, isBot, pageGroup, recordHit, sourceOf, traffic } from '@/lib/traffic';
import { hashPassword } from '@/lib/admin/access';
import { POST } from '@/app/api/hit/route';

vi.mock('@/lib/mongodb', () => ({ default: async () => mongoose }));

const uri = isolatedDatabase();
beforeAll(async () => {
    await mongoose.connect(uri);
    await Promise.all([TrafficCount.init(), TrafficSeen.init()]);
});
afterAll(async () => {
    if (mongoose.connection.name?.startsWith('devrecap_test_')) await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
});
afterEach(() => vi.unstubAllEnvs());

const DAY = 86_400_000;
const NOON = Date.UTC(2026, 11, 13, 6, 30); // 12:00 in India
const CHROME = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
const self = 'devrecap.site';

describe('classifying a visit', () => {
    it('groups pages by section', () => {
        expect(pageGroup('/')).toBe('Home');
        expect(pageGroup('/create?u=torvalds')).toBe('Create');
        expect(pageGroup('/u/github/torvalds')).toBe('Shared cards');
        expect(pageGroup('/purchases')).toBe('My cards');
        expect(pageGroup('/nothing-here')).toBe('Other');
    });
    it('names the site a visitor came from', () => {
        expect(sourceOf('https://t.co/abc123', undefined, self)).toBe('X');
        expect(sourceOf('https://www.google.co.in/', undefined, self)).toBe('Google');
        expect(sourceOf('https://www.linkedin.com/feed/', undefined, self)).toBe('LinkedIn');
        expect(sourceOf('https://devrecap.site/create', undefined, self)).toBe('Direct');
        expect(sourceOf('', undefined, self)).toBe('Direct');
        expect(sourceOf('not a url', undefined, self)).toBe('Direct');
        expect(sourceOf('https://blog.example.org/post', undefined, self)).toBe('blog.example.org');
        // A ?ref= tag on a shared link wins over the referrer
        expect(sourceOf('https://t.co/x', 'whatsapp', self)).toBe('WhatsApp');
        expect(sourceOf('', 'X', self)).toBe('X');
        expect(sourceOf('', 'My<Newsletter>', self)).toBe('mynewsletter');
    });
    it('tells devices and bots apart', () => {
        expect(deviceOf(CHROME)).toBe('Desktop');
        expect(deviceOf(IPHONE)).toBe('Mobile');
        expect(deviceOf('Mozilla/5.0 (Linux; Android 14; Pixel Tablet) AppleWebKit/537.36 Chrome/131.0 Safari/537.36')).toBe('Tablet');
        expect(isBot('Googlebot/2.1 (+http://www.google.com/bot.html)')).toBe(true);
        expect(isBot('Mozilla/5.0 HeadlessChrome/131.0')).toBe(true);
        expect(isBot('')).toBe(true);
        expect(isBot(CHROME)).toBe(false);
    });
});

describe('counting', () => {
    it('counts each person once a day, every page view, and summarises the last 30 days', async () => {
        const a = { ua: CHROME, ip: '203.0.113.1', self };
        expect((await recordHit({ ...a, path: '/', referrer: 'https://t.co/x', now: NOON })).fresh).toBe(true);
        expect((await recordHit({ ...a, path: '/create', now: NOON + 60_000 })).fresh).toBe(false);
        await recordHit({ ua: IPHONE, ip: '203.0.113.2', self, path: '/u/github/torvalds', tag: 'linkedin', now: NOON + 120_000 });
        // The same person tomorrow is a new daily visitor
        expect((await recordHit({ ...a, path: '/', now: NOON + DAY })).fresh).toBe(true);

        const t = await traffic('month', NOON + DAY + 60_000);
        expect(t.today).toEqual({ visitors: 1, views: 1 });
        expect(t.week).toEqual({ visitors: 3, views: 4 });
        expect(t.daily).toHaveLength(30);
        expect(t.daily.at(-1)).toEqual({ day: '2026-12-14', visitors: 1, views: 1 });
        expect(t.daily.at(-2)).toEqual({ day: '2026-12-13', visitors: 2, views: 3 });
        expect(t.online).toBe(1);
        expect(t.sources).toEqual([
            { key: 'Direct', n: 1 },
            { key: 'LinkedIn', n: 1 },
            { key: 'X', n: 1 },
        ]);
        expect(t.pages).toEqual([
            { key: 'Home', n: 2 },
            { key: 'Create', n: 1 },
            { key: 'Shared cards', n: 1 },
        ]);
        expect(t.devices).toEqual([
            { key: 'Desktop', n: 2 },
            { key: 'Mobile', n: 1 },
        ]);
        // The breakdown follows the chosen range
        const today = await traffic('today', NOON + DAY + 60_000);
        expect(today.sources).toEqual([{ key: 'Direct', n: 1 }]);
        expect(today.week).toEqual(t.week);
        // No raw IP addresses are kept
        const stored = JSON.stringify([await TrafficSeen.find().lean(), await TrafficCount.find().lean()]);
        expect(stored).not.toContain('203.0.113');
    });
});

describe('the page view endpoint', () => {
    const hit = (body: object, headers: Record<string, string> = {}) =>
        POST(
            new Request('https://devrecap.site/api/hit', {
                method: 'POST',
                body: JSON.stringify(body),
                headers: { 'user-agent': CHROME, origin: 'https://devrecap.site', 'x-forwarded-for': '198.51.100.7', ...headers },
            }),
        );
    const views = async () => (await TrafficCount.find({ kind: 'views' }).lean()).reduce((a, c) => a + c.n, 0);

    it('counts real page views and skips bots, other sites, the admin page and the unlocked owner', async () => {
        vi.stubEnv('ADMIN_PATH', 'k7Qm2xVp9LwRt4Zc8NbHy3Fd');
        vi.stubEnv('ADMIN_PASSWORD_HASH', hashPassword('a long admin password'));
        vi.stubEnv('ADMIN_SESSION_SECRET', 'x'.repeat(40));
        const before = await views();
        expect((await hit({ p: '/leaderboard', r: '' })).status).toBe(204);
        expect(await views()).toBe(before + 1);

        await hit({ p: '/' }, { 'user-agent': 'Googlebot/2.1' });
        await hit({ p: '/' }, { origin: 'https://evil.example' });
        await hit({ p: '/k7Qm2xVp9LwRt4Zc8NbHy3Fd' });
        await hit({ p: '/' }, { cookie: 'dr_admin=123.abc' });
        await hit({ p: '/api/admin' });
        await hit({ p: 'no-slash' });
        expect((await POST(new Request('https://devrecap.site/api/hit', { method: 'POST', body: 'not json', headers: { 'user-agent': CHROME } }))).status).toBe(204);
        expect(await views()).toBe(before + 1);
        // The secret admin address never reaches the stored counts
        expect(JSON.stringify(await TrafficCount.find().lean())).not.toContain('k7Qm2xVp9LwRt4Zc8NbHy3Fd');
    });
});
