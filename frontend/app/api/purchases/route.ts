import { NextResponse, type NextRequest } from 'next/server';
import connectToDatabase from '@/lib/mongodb';
import Purchase, { type IPurchase } from '@/models/Purchase';
import Transaction from '@/models/Transaction';
import { cardConfigSchema } from '@/lib/cards/catalog';
import { loadInputs, rendererVersion } from '@/lib/cards/render';
import { avatarDataUrl } from '@/lib/cards/assets';
import { loadUploadDataUrl, pinUpload } from '@/lib/uploads';
import { getRazorpay, razorpayKeys } from '@/lib/payments/razorpay';
import { purchaseSummary, reconcile, takeLegacyCredit } from '@/lib/payments/purchases';
import { getUserIdFromRequest } from '@/lib/verifyFirebaseToken';
import { rateLimit } from '@/lib/ratelimit';
import { currentOffer } from '@/lib/payments/offer';
import { StatsError } from '@/lib/stats';

export const runtime = 'nodejs';

const REUSE_WINDOW_MS = 60 * 60 * 1000;

function orderResponse(p: Pick<IPurchase, '_id' | 'razorpayOrderId' | 'amount'>, keyId: string) {
    return NextResponse.json({
        purchaseId: String(p._id),
        status: 'CREATED',
        keyId,
        order: { id: p.razorpayOrderId, amount: p.amount, currency: 'INR' },
    });
}

// Start buying the HD version of exactly this card
export async function POST(req: NextRequest) {
    const limited = rateLimit(req, 'purchase-create', 20, 60_000);
    if (limited) return limited;

    const userId = await getUserIdFromRequest(req);
    if (!userId) return NextResponse.json({ error: 'Please sign in to continue.' }, { status: 401 });

    let body: unknown;
    try {
        body = await req.json();
    } catch {
        return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
    }
    const parsed = cardConfigSchema.safeParse((body as { config?: unknown })?.config);
    if (!parsed.success) return NextResponse.json({ error: 'Invalid card options.' }, { status: 400 });
    const config = parsed.data;

    try {
        await connectToDatabase();

        // Fetch the data on the server; this is what gets frozen into the purchase
        const inputs = await loadInputs(config, loadUploadDataUrl);
        if (config.uploadId && !inputs.bgImage) {
            return NextResponse.json({ error: 'Your background photo has expired. Please upload it again.' }, { status: 410 });
        }

        const keys = razorpayKeys();
        const configKey = JSON.stringify(config);

        // Same card, recent unpaid order: resume it instead of creating duplicates
        const recent = await Purchase.find({
            userId,
            status: 'CREATED',
            paidVia: 'razorpay',
            createdAt: { $gt: new Date(Date.now() - REUSE_WINDOW_MS) },
        })
            .sort({ createdAt: -1 })
            .limit(5)
            .select('-stats')
            .lean<IPurchase[]>();
        const same = recent.find((p) => JSON.stringify(p.config) === configKey);
        if (same && keys) {
            const status = await reconcile(same);
            if (status === 'PAID') return NextResponse.json({ purchaseId: String(same._id), status: 'PAID' });
            if (status === 'CREATED') return orderResponse(same, keys.keyId);
        }

        // Freeze the resized avatar with the statistics so later profile edits cannot change a purchase.
        const snapshot = await Promise.all(
            inputs.stats.map(async (s) => ({
                ...s,
                avatarUrl: config.show.avatar ? ((await avatarDataUrl(s.avatarUrl)) ?? '') : '',
            })),
        );
        // Honour paid-but-unused credits from the previous version of the site
        const credit = await takeLegacyCredit(userId);
        if (credit) {
            try {
                const p = await Purchase.create({
                    userId,
                    kind: config.kind,
                    rendererVersion: rendererVersion(config),
                    config,
                    stats: snapshot,
                    amount: (credit.amount ?? 10) * 100,
                    paidVia: 'legacy-credit',
                    legacyTransactionId: String(credit._id),
                    status: 'PAID',
                    paidAt: new Date(),
                });
                await pinUpload(config.uploadId);
                return NextResponse.json({ purchaseId: String(p._id), status: 'PAID', paidVia: 'legacy-credit' });
            } catch (err) {
                await Transaction.updateOne({ _id: credit._id }, { $set: { status: 'PAID' }, $unset: { usedAt: 1 } });
                throw err;
            }
        }

        const rzp = getRazorpay();
        if (!rzp || !keys) {
            console.error('[purchases] RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET not set');
            return NextResponse.json({ error: 'Payments are not available right now. Please try again later.' }, { status: 503 });
        }

        // ₹10 while launch places remain (or this customer already has one), ₹49 after
        const { price } = await currentOffer(userId, true);
        const order = await rzp.orders.create({
            amount: price,
            currency: 'INR',
            receipt: `dr_${Date.now().toString(36)}_${userId.slice(0, 8)}`,
            notes: {
                userId,
                usernames: config.usernames.join(','),
                platform: config.platform,
                year: String(config.year),
                template: config.template,
            },
        });

        const p = await Purchase.create({
            userId,
            kind: config.kind,
            rendererVersion: rendererVersion(config),
            config,
            stats: snapshot,
            amount: price,
            razorpayOrderId: order.id,
            status: 'CREATED',
        });
        return orderResponse(p, keys.keyId);
    } catch (err) {
        if (err instanceof StatsError) return NextResponse.json({ error: err.message }, { status: err.status });
        const rzpError = (err as { error?: { description?: string } }).error?.description;
        console.error('[purchases] create failed:', rzpError ?? err);
        return NextResponse.json({ error: 'Could not start the payment. Please try again.' }, { status: 500 });
    }
}

// The signed-in user's cards, newest first. Unpaid orders are re-checked with Razorpay.
export async function GET(req: NextRequest) {
    const userId = await getUserIdFromRequest(req);
    if (!userId) return NextResponse.json({ error: 'Please sign in to continue.' }, { status: 401 });

    try {
        await connectToDatabase();
        const list = await Purchase.find({ userId, status: { $ne: 'FAILED' } })
            .sort({ createdAt: -1 })
            .limit(60)
            .select('-stats')
            .lean<IPurchase[]>();

        const stale = Date.now() - 3 * 24 * 60 * 60 * 1000;
        const toCheck = list.filter((p) => p.status === 'CREATED' && new Date(p.createdAt).getTime() > stale).slice(0, 5);
        for (const p of toCheck) p.status = await reconcile(p);

        const credits = await Transaction.countDocuments({ userId, status: 'PAID' });
        return NextResponse.json({
            purchases: list.filter((p) => p.status !== 'FAILED').map(purchaseSummary),
            legacyCredits: credits,
        });
    } catch (err) {
        console.error('[purchases] list failed:', err);
        return NextResponse.json({ error: 'Could not load your cards.' }, { status: 500 });
    }
}
