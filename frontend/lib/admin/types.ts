// Shapes shared by the admin API and the admin page. Safe to import in the browser.

export const ZONE = 'Asia/Kolkata';
const DAY = 86_400_000;
const IST = 19_800_000; // India has no daylight saving, so a fixed +5:30 offset is exact
export const startOfDay = (t: number) => Math.floor((t + IST) / DAY) * DAY - IST;
export const dayKey = (t: number) => new Date(t + IST).toISOString().slice(0, 10);

export type PayType = 'card' | 'spotlight';
export type PayStatus = 'paid' | 'pending' | 'failed' | 'refunded' | 'review';
export const payTypes = ['all', 'card', 'spotlight'] as const;
export const payStatuses = ['all', 'paid', 'pending', 'failed', 'refunded', 'review'] as const;

export type PaymentRow = {
    id: string;
    type: PayType;
    at: number; // when the order was created (cards) or last changed (Spotlight)
    user: string;
    email?: string;
    name?: string;
    item: string;
    detail: string;
    amount: number; // paise
    refunded: number; // paise
    status: PayStatus;
    via: 'razorpay' | 'legacy-credit';
    order?: string;
    payment?: string;
    method?: string;
    downloads?: number;
};

export type UserRow = {
    id: string;
    email?: string;
    name?: string;
    photo?: string;
    providers: string[];
    created?: number;
    firstSeen: number;
    lastSeen: number;
    visits: number;
    cards: number;
    bids: number;
    spent: number; // paise, after refunds
};

export type Money = { gross: number; refunded: number; count: number };
export type Day = { day: string; cards: number; spotlight: number };
export type Check = { label: string; ok: boolean; note: string };

export type Overview = {
    now: number;
    live: boolean; // live Razorpay keys
    money: { today: Money; week: Money; month: Money; all: Money };
    daily: Day[];
    users: { total: number; today: number; week: number; paying: number };
    cards: { sold: number; downloads: number; pending: number };
    spotlight: { bids: number; closes: number | null; subscribers: number; mode: string };
    latest: PaymentRow[];
    newest: UserRow[];
    checks: Check[];
};

export type Page<T> = { rows: T[]; next: number | null };

export const trafficRanges = ['today', 'week', 'month'] as const;
export type TrafficRange = (typeof trafficRanges)[number];
export type Visits = { visitors: number; views: number };
export type TrafficDay = Visits & { day: string };
export type Tally = { key: string; n: number };
export type Traffic = {
    now: number;
    online: number; // visitors active in the last 5 minutes
    today: Visits;
    week: Visits;
    month: Visits;
    daily: TrafficDay[];
    range: TrafficRange;
    pages: Tally[]; // page views per section
    sources: Tally[]; // visitors per referring site
    devices: Tally[]; // visitors per device type
};

export const statusLabel: Record<PayStatus, string> = {
    paid: 'Paid',
    pending: 'Awaiting payment',
    failed: 'Not paid',
    refunded: 'Refunded',
    review: 'Needs review',
};

export const providerLabel = (id: string) =>
    id === 'google.com' ? 'Google' : id === 'github.com' ? 'GitHub' : id === 'password' ? 'Email' : id;

export function rupees(paise: number) {
    const whole = paise % 100 === 0;
    return new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: 'INR',
        minimumFractionDigits: whole ? 0 : 2,
        maximumFractionDigits: whole ? 0 : 2,
    }).format(paise / 100);
}

export function stamp(ms: number) {
    return new Intl.DateTimeFormat('en-IN', {
        day: 'numeric',
        month: 'short',
        hour: 'numeric',
        minute: '2-digit',
        timeZone: ZONE,
    }).format(ms);
}

export function dayLabel(key: string) {
    return new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(key + 'T00:00:00Z'));
}
