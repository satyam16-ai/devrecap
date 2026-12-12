import 'server-only';
import crypto from 'node:crypto';
import Razorpay from 'razorpay';

// Remove whitespace, quotes and any hidden characters pasted into env vars
export const cleanKey = (key: string | undefined) => (key ? key.replace(/[^a-zA-Z0-9_]/g, '') : '');

export function razorpayKeys(): { keyId: string; keySecret: string } | null {
    const keyId = cleanKey(process.env.RAZORPAY_KEY_ID);
    const keySecret = cleanKey(process.env.RAZORPAY_KEY_SECRET);
    return keyId && keySecret ? { keyId, keySecret } : null;
}

let client: Razorpay | null = null;
export function getRazorpay(): Razorpay | null {
    const keys = razorpayKeys();
    if (!keys) return null;
    client ??= new Razorpay({ key_id: keys.keyId, key_secret: keys.keySecret });
    return client;
}

export type OrderState = { status: 'paid'; paymentId?: string } | { status: 'payable' } | { status: 'missing' } | { status: 'unknown' };

// Asks Razorpay what really happened to an order we still have as CREATED
export async function getRazorpayOrderState(rzp: Razorpay, orderId: string): Promise<OrderState> {
    try {
        const order = await rzp.orders.fetch(orderId);
        if (order.status === 'paid') {
            let paymentId: string | undefined;
            try {
                const payments = await rzp.orders.fetchPayments(orderId);
                paymentId = payments.items.find((p: { status: string }) => p.status === 'captured')?.id;
            } catch (e) {
                console.error('[razorpay] could not fetch payments for order', orderId, e);
            }
            return { status: 'paid', paymentId };
        }
        return { status: 'payable' };
    } catch (error) {
        const code = (error as { statusCode?: number }).statusCode;
        // Razorpay answers 400 "The id provided does not exist" for unknown orders
        if (code === 400 || code === 404) return { status: 'missing' };
        console.error('[razorpay] could not fetch order', orderId, error);
        return { status: 'unknown' };
    }
}

function safeEqualHex(expectedHex: string, received: unknown): boolean {
    const a = Buffer.from(expectedHex);
    const b = Buffer.from(String(received ?? ''));
    return a.length === b.length && crypto.timingSafeEqual(a, b);
}

// Checkout handler signature: HMAC_SHA256(order_id|payment_id, key_secret)
export function verifyPaymentSignature(orderId: string, paymentId: string, signature: unknown, keySecret: string): boolean {
    if (!orderId || !paymentId || !keySecret) return false;
    const expected = crypto.createHmac('sha256', keySecret).update(`${orderId}|${paymentId}`).digest('hex');
    return safeEqualHex(expected, signature);
}

// Webhook signature: HMAC_SHA256(raw body, webhook secret)
export function verifyWebhookSignature(rawBody: string, signature: unknown, secret: string): boolean {
    if (!secret) return false;
    const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
    return safeEqualHex(expected, signature);
}
