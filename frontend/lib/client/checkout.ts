// Browser-side purchase flow: create order -> Razorpay checkout -> verify -> download
import type { User } from 'firebase/auth';
import type { CardConfig } from '@/lib/cards/catalog';

interface RazorpaySuccess {
    razorpay_order_id: string;
    razorpay_payment_id: string;
    razorpay_signature: string;
}

interface RazorpayInstance {
    open(): void;
    close?(): void;
    on(event: string, cb: (res: unknown) => void): void;
}

declare global {
    interface Window {
        Razorpay?: new (options: Record<string, unknown>) => RazorpayInstance;
    }
}

export class CheckoutCancelled extends Error {
    constructor() {
        super('Payment cancelled');
        this.name = 'CheckoutCancelled';
    }
}

let scriptPromise: Promise<void> | null = null;

function loadRazorpay(): Promise<void> {
    if (typeof window !== 'undefined' && window.Razorpay) return Promise.resolve();
    scriptPromise ??= new Promise<void>((resolve, reject) => {
        const s = document.createElement('script');
        s.src = 'https://checkout.razorpay.com/v1/checkout.js';
        s.async = true;
        s.onload = () => resolve();
        s.onerror = () => {
            scriptPromise = null;
            reject(new Error('Could not load the payment window. Check your connection and try again.'));
        };
        document.body.appendChild(s);
    });
    return scriptPromise;
}

async function api<T>(user: User, url: string, init?: RequestInit): Promise<T> {
    const token = await user.getIdToken();
    const res = await fetch(url, {
        ...init,
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, ...(init?.headers ?? {}) },
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error((data as { error?: string }).error || 'Something went wrong. Please try again.');
    return data as T;
}

export type CheckoutStep = 'creating' | 'paying' | 'verifying';

interface CreateResponse {
    purchaseId: string;
    status: 'CREATED' | 'PAID';
    paidVia?: string;
    keyId?: string;
    order?: { id: string; amount: number; currency: string };
}

// Resolves with the purchase id once the card is paid for
export async function buyCard(
    user: User,
    config: CardConfig,
    onStep: (s: CheckoutStep) => void,
): Promise<{ purchaseId: string; paidVia?: string }> {
    onStep('creating');
    const created = await api<CreateResponse>(user, '/api/purchases', { method: 'POST', body: JSON.stringify({ config }) });
    if (created.status === 'PAID') return { purchaseId: created.purchaseId, paidVia: created.paidVia };
    if (!created.order || !created.keyId) throw new Error('Could not start the payment. Please try again.');

    await loadRazorpay();
    if (!window.Razorpay) throw new Error('Could not load the payment window. Please try again.');
    onStep('paying');

    const result = await new Promise<RazorpaySuccess>((resolve, reject) => {
        const rzp = new window.Razorpay!({
            key: created.keyId,
            amount: created.order!.amount,
            currency: created.order!.currency,
            order_id: created.order!.id,
            name: 'DevRecap',
            description: `HD card: ${config.usernames.join(' vs ')} ${config.year}`,
            prefill: { name: user.displayName ?? undefined, email: user.email ?? undefined },
            notes: { purchaseId: created.purchaseId },
            theme: { color: '#D4FF3A', backdrop_color: '#0A0A0B' },
            handler: (res: RazorpaySuccess) => resolve(res),
            modal: { ondismiss: () => reject(new CheckoutCancelled()), confirm_close: true, escape: true },
        });
        // On a failed attempt Razorpay keeps the window open so the buyer can retry
        rzp.on('payment.failed', () => {});
        rzp.open();
    });

    onStep('verifying');
    await api(user, '/api/purchases/verify', {
        method: 'POST',
        body: JSON.stringify({ purchaseId: created.purchaseId, ...result }),
    });
    return { purchaseId: created.purchaseId };
}

// Fetches the clean PNG with the user's token and saves it
export async function downloadPurchase(user: User, purchaseId: string): Promise<void> {
    const token = await user.getIdToken();
    const res = await fetch(`/api/purchases/${purchaseId}/download`, { headers: { Authorization: `Bearer ${token}` } });
    if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error((data as { error?: string }).error || 'Could not download your card.');
    }
    const blob = await res.blob();
    const name = res.headers.get('content-disposition')?.match(/filename="([^"]+)"/)?.[1] ?? 'devrecap-card.png';
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
export async function spotlightCheckout(user: User, bid: string) {
    const started = performance.now();
    const { remainingMs, ...order } = await api<{
        key: string;
        order_id: string;
        amount: number;
        currency: string;
        remainingMs: number;
    }>(user, '/api/spotlight', {
        method: 'POST',
        body: JSON.stringify({ action: 'checkout', bid }),
    });
    await loadRazorpay();
    if (!window.Razorpay) throw new Error('Checkout did not load.');
    const remaining = Math.floor((remainingMs - (performance.now() - started)) / 1000);
    if (remaining <= 0) throw Error('The offer expired.');
    let timer: number | undefined;
    const data = await new Promise<RazorpaySuccess>((resolve, reject) => {
        const instance = new window.Razorpay!({
            ...order,
            timeout: remaining,
            name: 'DevRecap Spotlight',
            description: 'Featured placement for one round',
            handler: resolve,
            modal: { ondismiss: () => reject(new CheckoutCancelled()) },
        });
        timer = window.setTimeout(() => {
            reject(Error('The checkout window ended. Check My bids for payment status.'));
            instance.close?.();
        }, remaining * 1000);
        instance.open();
    }).finally(() => window.clearTimeout(timer));
    await api(user, '/api/spotlight', { method: 'POST', body: JSON.stringify({ ...data, action: 'verify', bid }) });
}
