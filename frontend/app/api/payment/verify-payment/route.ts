import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import connectToDatabase from '@/lib/mongodb';
import Transaction from '@/models/Transaction';
import { getUserIdFromRequest } from '@/lib/verifyFirebaseToken';

// Remove whitespace, quotes and any hidden characters pasted into env vars
const cleanKey = (key: string | undefined) => {
    if (!key) return '';
    return key.replace(/[^a-zA-Z0-9_]/g, '');
};

export async function POST(req: NextRequest) {
    try {
        const userId = await getUserIdFromRequest(req);
        if (!userId) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = await req.json();

        if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
            return NextResponse.json({ error: 'Missing payment details' }, { status: 400 });
        }

        // Verify Signature (constant-time comparison)
        const body = `${razorpay_order_id}|${razorpay_payment_id}`;
        const expectedSignature = crypto
            .createHmac('sha256', cleanKey(process.env.RAZORPAY_KEY_SECRET))
            .update(body)
            .digest('hex');

        const expected = Buffer.from(expectedSignature);
        const received = Buffer.from(String(razorpay_signature));
        const isValid = expected.length === received.length && crypto.timingSafeEqual(expected, received);

        await connectToDatabase();

        const transaction = await Transaction.findOne({
            razorpayOrderId: razorpay_order_id,
            userId
        });

        if (!transaction) {
            return NextResponse.json({ error: 'Transaction not found' }, { status: 404 });
        }

        // Already verified (e.g. the handler fired twice): don't downgrade it
        if (transaction.status === 'PAID' || transaction.status === 'USED') {
            return NextResponse.json({ success: true, status: transaction.status });
        }

        if (isValid) {
            transaction.status = 'PAID';
            transaction.razorpayPaymentId = razorpay_payment_id;
            await transaction.save();
            return NextResponse.json({ success: true, status: 'PAID' });
        }

        // Leave the order as CREATED: if it was really paid, create-order will
        // confirm that with Razorpay and grant the credit on the next attempt.
        console.error('Invalid Razorpay signature for order', razorpay_order_id);
        return NextResponse.json({ error: 'Invalid Signature', status: 'FAILED' }, { status: 400 });

    } catch (error: any) {
        console.error('Verify Payment Error:', error);
        return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
    }
}
