import mongoose, { Schema, type Model } from 'mongoose';
import type { Round, Entry, Offer, Award, Notice, Audit, Payment, Settings } from '@/lib/spotlight/types';

// One document per round is the atomic write boundary for its bids, offers and awards.
// This also works on a standalone Mongo server without replica-set transactions.
const Bid = new Schema<Entry>(
    {
        id: String,
        user: String,
        card: String,
        amount: Number,
        at: Number,
        handle: String,
        platform: String,
        consent: Boolean,
        email: String,
        contact: String,
    },
    { _id: false },
);
const Notification = new Schema<Notice>(
    { user: String, at: Number, text: String, kind: String, sent: Boolean },
    { _id: false },
);
const AuditLog = new Schema<Audit>({ actor: String, at: Number, action: String }, { _id: false });
const Invitation = new Schema<Offer>({ bid: String, opened: Number, until: Number }, { _id: false });
const Placement = new Schema<Award>({ bid: String, payment: String, at: Number }, { _id: false });
const round = new Schema<Round>(
    {
        _id: String,
        mode: String,
        open: Number,
        close: Number,
        start: Number,
        end: Number,
        window: Number,
        spots: Number,
        minimum: Number,
        step: Number,
        prize: { type: new Schema({ title: String, minimum: Number }, { _id: false }), default: undefined },
        rev: Number,
        closed: Boolean,
        bids: [Bid],
        offers: [Invitation],
        awards: [Placement],
        hidden: [String],
        notifications: [Notification],
        audit: [AuditLog],
        broadcast: Boolean,
        prizeSent: Number,
    },
    { versionKey: false },
);
round.index({ mode: 1, start: -1 });
round.index({ 'bids.user': 1, start: -1 });
round.index({ closed: 1, close: 1 });
round.index({ 'notifications.sent': 1, start: -1 });
const pay = new Schema<Payment>(
    {
        _id: String,
        round: String,
        user: String,
        amount: Number,
        until: Number,
        order: { type: String, unique: true, sparse: true },
        capture: { type: String, unique: true, sparse: true },
        contact: String,
        status: String,
        updated: Number,
        refunded: Number,
    },
    { versionKey: false },
);
pay.index({ status: 1, updated: 1 });
pay.index({ updated: -1 });

// Browser push subscriptions. `user` is set when the subscriber was signed in, for alerts about their own bids.
export type AlertSubscription = {
    _id: string; // sha256 of the endpoint
    endpoint: string;
    keys: { p256dh: string; auth: string };
    user?: string;
    rounds: boolean; // wants an alert when every new round opens
    created: number;
};
const alert = new Schema<AlertSubscription>(
    {
        _id: String,
        endpoint: String,
        keys: { p256dh: String, auth: String },
        user: String,
        rounds: Boolean,
        created: Number,
    },
    { versionKey: false },
);
alert.index({ user: 1 });
alert.index({ rounds: 1 });

type Config = { _id: string; settings: Settings; audit: Audit[] };
type Report = { _id: string; user: string; ref: string; reason: string; at: number; resolved: boolean; audit: Audit[] };
function bind<T>(name: string, schema: Schema<T>): Model<T> {
    return (mongoose.models[name] as Model<T>) || mongoose.model<T>(name, schema);
}
export const Rounds = bind('SpotlightRound', round);
export const Payments = bind('SpotlightPayment', pay);
export const Alerts = bind('SpotlightAlert', alert);
export const Configs = bind(
    'SpotlightConfig',
    new Schema<Config>({ _id: String, settings: Schema.Types.Mixed, audit: [AuditLog] }),
);
export const Reports = bind(
    'SpotlightReport',
    new Schema<Report>({
        _id: String,
        user: String,
        ref: String,
        reason: String,
        at: Number,
        resolved: Boolean,
        audit: [AuditLog],
    }),
);
