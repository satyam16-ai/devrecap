import 'server-only';
import Purchase from '@/models/Purchase';
import { LAUNCH_CUSTOMERS, LAUNCH_PAISE, LIST_PAISE, type Offer } from '@/lib/pricing';

// A launch place is taken by a customer's first paid card at the launch price.
// Refunded cards and the site's own admin accounts don't use up places.
let cached: { at: number; buyers: string[] } | null = null;

async function launchBuyers(fresh: boolean) {
    const now = Date.now();
    if (!fresh && cached && now - cached.at < 15_000) return cached.buyers;
    const admins = (process.env.SPOTLIGHT_ADMIN_UIDS || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
    const buyers = (
        await Purchase.distinct('userId', {
            status: 'PAID',
            paidVia: 'razorpay',
            amount: LAUNCH_PAISE,
            userId: { $nin: admins },
            $expr: { $lt: [{ $ifNull: ['$refunded', 0] }, '$amount'] },
        })
    ).map(String);
    cached = { at: now, buyers };
    return buyers;
}

// fresh: skip the 15 second cache, for pricing a new order
export async function currentOffer(userId?: string | null, fresh = false): Promise<Offer> {
    const buyers = await launchBuyers(fresh);
    const left = Math.max(0, LAUNCH_CUSTOMERS - buyers.length);
    const yours = !!userId && buyers.includes(userId);
    return {
        price: left > 0 || yours ? LAUNCH_PAISE : LIST_PAISE,
        list: LIST_PAISE,
        launch: LAUNCH_PAISE,
        total: LAUNCH_CUSTOMERS,
        left,
        yours,
    };
}
