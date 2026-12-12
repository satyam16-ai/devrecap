export const DAY = 86400000,
    MIN = 60000;
export const defaults = {
    opening: Array.from({ length: 20 }, (_, i) => 100 * (i < 3 ? [99, 79, 59][i] : i < 5 ? 49 : i < 10 ? 29 : 19)),
    steps: Array.from({ length: 20 }, (_, i): number => (i < 3 ? 1000 : 500)),
    lead: 120,
    window: 20,
    duration: 22,
    paused: false,
};
export type Settings = typeof defaults;
export type Mode = 'test' | 'live' | 'off';
export type Entry = {
    id: string;
    user: string;
    card: string;
    amount: number;
    position: number;
    at: number;
    handle: string;
    platform: string;
    consent: true;
};
export type Offer = { bid: string; until: number; opened: number };
export type Award = { bid: string; payment: string; at: number };
export type Slot = { position: number; opening: number; step: number; offers: Offer[]; award?: Award; hidden?: boolean };
export type Notice = { user: string; at: number; text: string };
export type Round = {
    _id: string;
    mode: Mode;
    start: number;
    end: number;
    close: number;
    open: number;
    window: number;
    rev: number;
    slots: Slot[];
    bids: Entry[];
    notifications: Notice[];
    audit: Audit[];
    closed: boolean;
};
export type Audit = { actor: string; at: number; action: string };
export type Card = {
    id: string;
    avatar?: string; // profile photo from GitHub or LeetCode
    position: number;
    handle: string;
    platform: string;
    year: number;
    total: number;
    label: string;
    streak: number;
    until: number;
    from: number;
    format: string;
};
export type Position = { position: number; highest: number; minimum: number; step: number; card?: Card };
export type Board = {
    now: number;
    mode: Mode;
    zone: string;
    start: number;
    close: number;
    open: number;
    end: number;
    paused: boolean;
    positions: Position[];
    history: Card[];
};
export type Payment = {
    _id: string;
    round: string;
    user: string;
    amount: number;
    until: number;
    order?: string;
    capture?: string;
    status: 'creating' | 'ready' | 'captured' | 'review' | 'refunded';
    updated: number;
};
export type Account = {
    admin: boolean;
    items: (Entry & { state: string; start: number; end: number; until?: number; payment?: Payment })[];
    notices: Notice[];
    cards: { id: string; title: string }[];
};
export const money = (n: number) => '₹' + (n / 100).toLocaleString('en-IN');
