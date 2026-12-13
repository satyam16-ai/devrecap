export const DAY = 86400000,
    MIN = 60000;

// Spotlight runs non-stop in rounds. While one round's winners are featured, the next round takes bids.
// The highest bids win, each winner pays their own bid, and a higher bid means a higher spot.
export const defaults = {
    period: 60, // minutes: how long bidding lasts, and how long winners stay featured
    window: 5, // minutes a winner has to pay before the next bidder gets the spot
    spots: 10, // winners per round
    minimum: 3000, // paise: the lowest bid, ₹30
    step: 500, // paise: how much a bidder must raise their own bid by, ₹5
    paused: false,
    alertGap: 4, // hours: the least time between two "new round" alerts, so subscribers get only a few a day
    // An optional prize for #1. It is only given when the winning bid reaches `minimum`,
    // so the bid always covers what the prize costs.
    prize: { title: '', minimum: 0 },
};
export type Settings = typeof defaults;
export type Prize = Settings['prize'];
export type Mode = 'test' | 'live' | 'off';

export type Entry = {
    id: string;
    user: string;
    card: string;
    amount: number;
    at: number;
    handle: string;
    platform: string;
    consent: true;
    email?: string; // public only because the bidder ticked "show my email"
    contact?: string; // private: where to email this bidder about their bid, if they asked
};
export type Offer = { bid: string; opened: number; until: number };
export type Award = { bid: string; payment: string; at: number };
export type Notice = { user: string; at: number; text: string; kind: 'outbid' | 'offer' | 'paid' | 'prize'; sent?: boolean };
export type Audit = { actor: string; at: number; action: string };

export type Round = {
    _id: string; // mode + '-' + start
    mode: Mode;
    open: number; // bidding opens
    close: number; // bidding closes and winners are asked to pay
    start: number; // featured from (same moment as close)
    end: number; // featured until
    window: number; // ms each winner has to pay
    spots: number;
    minimum: number;
    step: number;
    prize?: Prize;
    rev: number;
    closed: boolean; // every spot is settled
    bids: Entry[];
    offers: Offer[];
    awards: Award[];
    hidden: string[]; // bid ids removed by moderation
    notifications: Notice[];
    audit: Audit[];
    broadcast?: boolean; // the "round is open" alert went out
    prizeSent?: number; // when the operator delivered the prize
};

// The public face of a bidder or winner
export type Leader = {
    handle: string;
    platform: string;
    avatar?: string;
    name?: string; // display name from the card
    email?: string; // only when the bidder chose to share it
};
export type Spot = Leader & {
    ref: string; // round_bid: for photos, card images and reports
    rank: number;
    amount: number;
    state: 'bid' | 'paying' | 'paid';
    format?: string; // card or story, for the card image's shape
};
export type Winner = Spot & { start: number; end: number };
export type Board = {
    now: number;
    mode: Mode;
    zone: string;
    paused: boolean;
    period: number; // ms
    window: number; // ms
    spots: number;
    minimum: number;
    step: number;
    prize?: Prize;
    push?: string; // public key for browser alerts, when they are set up
    bidding: { id: string; open: number; close: number; start: number; end: number; bidders: number; cutoff: number; top: Spot[] };
    live: { id: string; start: number; end: number; top: Spot[] } | null;
    history: Winner[]; // recent #1 winners
};
export type Payment = {
    _id: string;
    round: string;
    user: string;
    amount: number;
    until: number;
    order?: string;
    capture?: string;
    contact?: string; // the payer's sign-in email, for prize delivery; never public
    status: 'creating' | 'ready' | 'captured' | 'review' | 'refunded';
    refunded?: number; // paise refunded through Razorpay
    updated: number;
};
export type Item = {
    id: string;
    round: string;
    amount: number;
    at: number;
    handle: string;
    open: number;
    close: number;
    start: number;
    end: number;
    state: string;
    rank?: number;
    until?: number;
    payment?: Payment;
};
export type Account = {
    admin: boolean;
    items: Item[];
    notices: Notice[];
    cards: { id: string; title: string }[];
};
export const money = (n: number) => '₹' + (n / 100).toLocaleString('en-IN');
