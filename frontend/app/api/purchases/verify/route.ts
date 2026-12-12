import { NextResponse, type NextRequest } from 'next/server';
import connectToDatabase from '@/lib/mongodb';
import Purchase, { type IPurchase } from '@/models/Purchase';
import { isPurchaseId, markPaid } from '@/lib/payments/purchases';
import { razorpayKeys, verifyPaymentSignature } from '@/lib/payments/razorpay';
import { getUserIdFromRequest } from '@/lib/verifyFirebaseToken';
import { rateLimit } from '@/lib/ratelimit';

export const runtime = 'nodejs';

// Called by the checkout handler after Razorpay reports success
export async function POST(req: NextRequest) {
    const limited = rateLimit(req, 'purchase-verify', 30, 60_000);
    if (limited) return limited;

    const userId = await getUserIdFromRequest(req);
    if (!userId) return NextResponse.json({ error: 'Please sign in to continue.' }, { status: 401 });

    const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
    const purchaseId = body?.purchaseId;
    const orderId = typeof body?.razorpay_order_id === 'string' ? body.razorpay_order_id : '';
    const paymentId = typeof body?.razorpay_payment_id === 'string' ? body.razorpay_payment_id : '';
    const signature = body?.razorpay_signature;
    if (!isPurchaseId(purchaseId) || !orderId || !paymentId || !signature) {
        return NextResponse.json({ error: 'Missing payment details.' }, { status: 400 });
    }

    try {
        await connectToDatabase();
        const p = await Purchase.findOne({ _id: purchaseId, userId }).select('status razorpayOrderId').lean<IPurchase>();
        if (!p) return NextResponse.json({ error: 'Purchase not found.' }, { status: 404 });
        if (p.razorpayOrderId !== orderId) return NextResponse.json({ error: 'This payment does not belong to this card.' }, { status: 400 });
        if (p.status === 'PAID') return NextResponse.json({ status: 'PAID' });

        const keys = razorpayKeys();
        if (!keys || !verifyPaymentSignature(orderId, paymentId, signature, keys.keySecret)) {
            // Leave it CREATED: if the money really moved, the webhook or reconciliation will catch it
            console.error('[purchases/verify] invalid signature for order', orderId);
            return NextResponse.json({ error: 'We could not verify this payment.' }, { status: 400 });
        }

        await markPaid({ _id: p._id }, paymentId);
        return NextResponse.json({ status: 'PAID' });
    } catch (err) {
        console.error('[purchases/verify] failed:', err);
        return NextResponse.json({ error: 'Could not verify the payment. If you were charged, your card will appear under My cards shortly.' }, { status: 500 });
    }
}
