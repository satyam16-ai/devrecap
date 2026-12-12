import { NextRequest, NextResponse } from 'next/server';
import Razorpay from 'razorpay';
import connectToDatabase from '@/lib/mongodb';
import Transaction from '@/models/Transaction';
import { getUserIdFromRequest } from '@/lib/verifyFirebaseToken';

// Remove whitespace, quotes and any hidden characters pasted into env vars
const cleanKey = (key: string | undefined) => {
    if (!key) return '';
    return key.replace(/[^a-zA-Z0-9_]/g, '');
};

const PRICE_INR = 10;

type OrderState =
    | { status: 'paid'; paymentId?: string }
    | { status: 'payable' }
    | { status: 'missing' }
    | { status: 'unknown' };

// Asks Razorpay what really happened to an order we have marked as CREATED
async function getRazorpayOrderState(razorpay: Razorpay, orderId: string): Promise<OrderState> {
    try {
        const order = await razorpay.orders.fetch(orderId);
        if (order.status === 'paid') {
            let paymentId: string | undefined;
            try {
                const payments = await razorpay.orders.fetchPayments(orderId);
                paymentId = payments.items.find((p: { status: string }) => p.status === 'captured')?.id;
            } catch (e) {
                console.error('Could not fetch payments for order', orderId, e);
            }
            return { status: 'paid', paymentId };
        }
        return { status: 'payable' };
    } catch (error: any) {
        // Razorpay answers 400 "The id provided does not exist" for unknown orders
        if (error?.statusCode === 400 || error?.statusCode === 404) {
            return { status: 'missing' };
        }
        console.error('Could not fetch Razorpay order', orderId, error);
        return { status: 'unknown' };
    }
}

export async function POST(req: NextRequest) {
    try {
        const keyId = cleanKey(process.env.RAZORPAY_KEY_ID);
        const keySecret = cleanKey(process.env.RAZORPAY_KEY_SECRET);
        if (!keyId || !keySecret) {
            console.error('Create Order Error: RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET not set');
            return NextResponse.json({ error: 'Payments are not configured on the server' }, { status: 500 });
        }

        // 1. Authenticate User
        const userId = await getUserIdFromRequest(req);
        if (!userId) {
            return NextResponse.json({ error: 'Unauthorized: Invalid Token' }, { status: 401 });
        }

        const { githubUsername, year = new Date().getFullYear(), provider } = await req.json();

        if (!githubUsername || !provider) {
            return NextResponse.json({ error: 'Missing fields' }, { status: 400 });
        }

        // 2. Connect DB
        await connectToDatabase();

        const razorpay = new Razorpay({ key_id: keyId, key_secret: keySecret });

        // 3. Check for an unused credit first
        const paidTx = await Transaction.findOne({ userId, status: 'PAID' });
        if (paidTx) {
            return NextResponse.json({
                error: 'You have an unused premium credit.',
                code: 'UNUSED_CREDIT'
            }, { status: 400 });
        }

        // 4. Check pending orders against Razorpay before resuming them
        const pendingTxs = await Transaction.find({ userId, status: 'CREATED' }).sort({ createdAt: -1 });
        for (const pendingTx of pendingTxs) {
            const state = await getRazorpayOrderState(razorpay, pendingTx.razorpayOrderId);

            if (state.status === 'paid') {
                // Paid at Razorpay but never verified here (e.g. the tab closed
                // right after paying). Give the user the credit they paid for.
                pendingTx.status = 'PAID';
                if (state.paymentId) pendingTx.razorpayPaymentId = state.paymentId;
                await pendingTx.save();
                return NextResponse.json({
                    error: 'You have an unused premium credit.',
                    code: 'UNUSED_CREDIT'
                }, { status: 400 });
            }

            if (state.status === 'payable' && pendingTx === pendingTxs[0]) {
                // Still payable: let the client resume the newest one
                return NextResponse.json({
                    error: 'Pending payment exists',
                    code: 'PENDING_PAYMENT',
                    orderId: pendingTx.razorpayOrderId,
                    amount: pendingTx.amount * 100,
                    currency: 'INR',
                    key: keyId
                }, { status: 400 });
            }

            if (state.status === 'missing') {
                // Order doesn't exist for these keys (e.g. created with test keys
                // before switching to live). It can never be paid: retire it.
                pendingTx.status = 'FAILED';
                await pendingTx.save();
            }
            // state 'unknown' (Razorpay unreachable) or an older payable order:
            // leave it as is and fall through
        }

        // 5. Create Order
        const order = await razorpay.orders.create({
            amount: PRICE_INR * 100, // paise
            currency: 'INR',
            receipt: `rcpt_${userId.substring(0, 10)}_${Date.now()}`,
            notes: { userId, githubUsername: String(githubUsername), year: String(year) }
        });

        // 6. Save Transaction
        await Transaction.create({
            userId,
            provider,
            githubUsername,
            year,
            amount: PRICE_INR,
            razorpayOrderId: order.id,
            status: 'CREATED'
        });

        return NextResponse.json({
            id: order.id,
            amount: order.amount,
            currency: order.currency,
            key: keyId
        });

    } catch (error: any) {
        console.error('Create Order Error:', error);

        // Razorpay API errors look like { statusCode, error: { description, code } }
        let errorMessage = 'Internal Error';
        if (error?.statusCode && error?.error) {
            errorMessage = `Razorpay Error: ${error.error.description || 'request failed'}`;
        }

        return NextResponse.json({ error: errorMessage }, { status: 500 });
    }
}
