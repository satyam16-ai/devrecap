import 'server-only';
import mongoose, { type QueryFilter } from 'mongoose';
import Purchase, { type IPurchase } from '@/models/Purchase';
import Transaction from '@/models/Transaction';
import { pinUpload } from '@/lib/uploads';
import { getRazorpay, getRazorpayOrderState } from './razorpay';

export const isPurchaseId = (id: unknown): id is string => typeof id === 'string' && mongoose.isValidObjectId(id) && /^[0-9a-f]{24}$/i.test(id);

// CREATED -> PAID exactly once (safe if the handler, verify and webhook all race)
export async function markPaid(filter: QueryFilter<IPurchase>, paymentId?: string): Promise<IPurchase | null> {
    const query: QueryFilter<IPurchase> = { ...filter, status: { $ne: 'PAID' } };
    const updated = await Purchase.findOneAndUpdate(
        query,
        { $set: { status: 'PAID', paidAt: new Date(), ...(paymentId ? { razorpayPaymentId: paymentId } : {}) } },
        { returnDocument: 'after' },
    ).lean<IPurchase>();
    if (updated) await pinUpload(updated.config?.uploadId);
    return updated;
}

// Checks a CREATED purchase with Razorpay; returns the up-to-date status
export async function reconcile(p: Pick<IPurchase, '_id' | 'status' | 'razorpayOrderId'>): Promise<IPurchase['status']> {
    if (p.status !== 'CREATED' || !p.razorpayOrderId) return p.status;
    const rzp = getRazorpay();
    if (!rzp) return p.status;
    const state = await getRazorpayOrderState(rzp, p.razorpayOrderId);
    if (state.status === 'paid') {
        await markPaid({ _id: p._id }, state.paymentId);
        return 'PAID';
    }
    if (state.status === 'missing') {
        // created with other keys (e.g. test keys before going live): it can never be paid
        await Purchase.updateOne({ _id: p._id, status: 'CREATED' }, { $set: { status: 'FAILED' } });
        return 'FAILED';
    }
    return 'CREATED';
}

// Paid-but-unused credit from the old ₹10 flow. Atomically spends one, or returns null.
export async function takeLegacyCredit(userId: string) {
    return Transaction.findOneAndUpdate(
        { userId, status: 'PAID' },
        { $set: { status: 'USED', usedAt: new Date() } },
        { sort: { createdAt: 1 }, returnDocument: 'after' },
    ).lean();
}

// Public shape sent to the browser (no stats blobs, no internal ids)
export function purchaseSummary(p: IPurchase) {
    return {
        id: String(p._id),
        status: p.status,
        kind: p.kind,
        amount: p.amount,
        paidVia: p.paidVia,
        createdAt: p.createdAt,
        paidAt: p.paidAt ?? null,
        downloads: p.downloads ?? 0,
        card: {
            usernames: p.config.usernames,
            platform: p.config.platform,
            year: p.config.year,
            template: p.config.template,
            palette: p.config.palette,
            format: p.config.format,
        },
    };
}
