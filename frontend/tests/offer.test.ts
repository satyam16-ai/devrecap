import { describe, it, beforeAll, afterAll, expect, vi } from 'vitest';
import mongoose from 'mongoose';
import { isolatedDatabase } from './testdb';
import Purchase from '@/models/Purchase';
import { defaultConfig } from '@/lib/cards/catalog';
import { fixtureStats } from './fixtures';
import { currentOffer } from '@/lib/payments/offer';
import { LAUNCH_CUSTOMERS, LAUNCH_PAISE, LIST_PAISE } from '@/lib/pricing';

const uri = isolatedDatabase();
beforeAll(async () => {
    vi.stubEnv('SPOTLIGHT_ADMIN_UIDS', 'owner');
    await mongoose.connect(uri);
    await Purchase.init();
});
afterAll(async () => {
    if (mongoose.connection.name?.startsWith('devrecap_test_')) await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
    vi.unstubAllEnvs();
});

const config = defaultConfig({ usernames: ['octocat'], year: 2026, platform: 'github' });
const stats = [fixtureStats('octocat', 2026)];
const buy = (userId: string, o: Record<string, unknown> = {}) =>
    Purchase.create({ userId, kind: 'recap', status: 'PAID', amount: LAUNCH_PAISE, config, stats, ...o });

describe('launch offer', () => {
    it('gives the first 50 paying customers the launch price, then the regular price', async () => {
        expect(await currentOffer('anyone', true)).toEqual({
            price: LAUNCH_PAISE,
            list: LIST_PAISE,
            launch: LAUNCH_PAISE,
            total: LAUNCH_CUSTOMERS,
            left: 50,
            yours: false,
        });
        // These never take a place: the owner, a refunded card, an unpaid checkout, an old-site credit
        await buy('owner');
        await buy('refunded', { refunded: LAUNCH_PAISE });
        await buy('unpaid', { status: 'CREATED' });
        await buy('credit', { paidVia: 'legacy-credit' });
        // A second card from the same customer doesn't take a second place
        await buy('c0');
        await buy('c0');
        expect((await currentOffer(null, true)).left).toBe(49);

        for (let i = 1; i < LAUNCH_CUSTOMERS; i++) await buy('c' + i);
        const after = await currentOffer('newcomer', true);
        expect(after).toMatchObject({ left: 0, price: LIST_PAISE, yours: false });
        // A launch customer keeps the launch price for their next cards
        expect(await currentOffer('c7', true)).toMatchObject({ left: 0, price: LAUNCH_PAISE, yours: true });
        // Regular-price sales don't change anything
        await buy('newcomer', { amount: LIST_PAISE });
        expect(await currentOffer('newcomer', true)).toMatchObject({ price: LIST_PAISE, yours: false });
    });
});
