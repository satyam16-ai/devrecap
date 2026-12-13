import 'server-only';
import Purchase from '@/models/Purchase';
import { Payments } from '@/models/Spotlight';

// Records the total refunded on a Razorpay payment (refunds are made in the Razorpay dashboard).
// Only ever raises the stored amount, so a late or repeated webhook can't undo a bigger refund.
export async function recordRefund(paymentId: string, refunded: number) {
    if (!paymentId || !(refunded > 0)) return;
    const lower = { $or: [{ refunded: { $exists: false } }, { refunded: { $lt: refunded } }] };
    await Promise.all([
        Purchase.updateOne({ razorpayPaymentId: paymentId, ...lower }, { $set: { refunded, refundedAt: new Date() } }),
        Payments.updateOne({ capture: paymentId, ...lower }, { $set: { refunded } }),
    ]);
}
