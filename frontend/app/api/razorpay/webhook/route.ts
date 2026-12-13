import { reconcileSpotlight } from '@/lib/spotlight/service';
import { NextResponse, type NextRequest } from 'next/server';
import connectToDatabase from '@/lib/mongodb';
import Transaction from '@/models/Transaction';
import { markPaid } from '@/lib/payments/purchases';
import { verifyWebhookSignature } from '@/lib/payments/razorpay';

export const runtime = 'nodejs';

interface WebhookBody {
    event?: string;
    payload?: {
        payment?: { entity?: { id?: string; order_id?: string; status?: string } };
        order?: { entity?: { id?: string; status?: string } };
    };
}

// Safety net: marks orders paid even if the buyer closed the tab before our handler ran.
// Configure in Razorpay Dashboard -> Webhooks with events payment.captured and order.paid.
export async function POST(req: NextRequest) {
    const secret = process.env.RAZORPAY_WEBHOOK_SECRET?.trim() ?? '';
    const raw = await req.text();
    if (!verifyWebhookSignature(raw, req.headers.get('x-razorpay-signature'), secret)) {
        return NextResponse.json({ error: 'Invalid signature' }, { status: 400 });
    }

    let body: WebhookBody;
    try {
        body = JSON.parse(raw);
    } catch {
        return NextResponse.json({ error: 'Invalid body' }, { status: 400 });
    }

    const payment = body.payload?.payment?.entity;
    const orderId = payment?.order_id ?? body.payload?.order?.entity?.id;
    const captured = body.event === 'order.paid' || (body.event === 'payment.captured' && payment?.status === 'captured');
    if (!orderId || !captured) return NextResponse.json({ ok: true, ignored: true });

    try {
        await connectToDatabase();
        await markPaid({ razorpayOrderId: orderId }, payment?.id);
        await reconcileSpotlight(orderId);
        // Orders from the previous version of the site become usable credits
        await Transaction.updateOne(
            { razorpayOrderId: orderId, status: 'CREATED' },
            { $set: { status: 'PAID', ...(payment?.id ? { razorpayPaymentId: payment.id } : {}) } },
        );
        return NextResponse.json({ ok: true });
    } catch (err) {
        console.error('[razorpay/webhook] failed:', err);
        // 500 makes Razorpay retry later
        return NextResponse.json({ error: 'Temporary failure' }, { status: 500 });
    }
}
