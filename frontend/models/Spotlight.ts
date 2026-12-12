import mongoose, { Schema, type Model } from 'mongoose';
import type { Round, Entry, Offer, Award, Notice, Audit, Payment, Settings } from '@/lib/spotlight/types';

// The daily document is the atomic write boundary for all 20 independent slots.
// This also works on the existing standalone Mongo server without replica-set transactions.
const Bid = new Schema<Entry>(
    {
        id: String,
        user: String,
        card: String,
        amount: Number,
        position: Number,
        at: Number,
        handle: String,
        platform: String,
        consent: Boolean,
    },
    { _id: false },
);
const Notification = new Schema<Notice>({ user: String, at: Number, text: String }, { _id: false });
const AuditLog = new Schema<Audit>({ actor: String, at: Number, action: String }, { _id: false });
const Invitation = new Schema<Offer>({ bid: String, until: Number, opened: Number }, { _id: false });
const SpotlightPlacement = new Schema<Award>({ bid: String, payment: String, at: Number }, { _id: false });
const Auction = new Schema(
    { position: Number, opening: Number, step: Number, offers: [Invitation], award: SpotlightPlacement, hidden: Boolean },
    { _id: false },
);
const daily = new Schema<Round>(
    {
        _id: String,
        mode: String,
        start: Number,
        end: Number,
        open: Number,
        close: Number,
        window: Number,
        rev: Number,
        slots: [Auction],
        bids: [Bid],
        notifications: [Notification],
        audit: [AuditLog],
        closed: Boolean,
    },
    { versionKey: false },
);
daily.index({ mode: 1, start: -1 });
daily.index({ 'bids.user': 1, start: -1 });
daily.index({ closed: 1, close: 1 });
const pay = new Schema<Payment>(
    {
        _id: String,
        round: String,
        user: String,
        amount: Number,
        until: Number,
        order: { type: String, unique: true, sparse: true },
        capture: { type: String, unique: true, sparse: true },
        status: String,
        updated: Number,
    },
    { versionKey: false },
);
pay.index({ status: 1, updated: 1 });
type Config = { _id: string; settings: Settings; audit: Audit[] };
type Report = { _id: string; user: string; ref: string; reason: string; at: number; resolved: boolean; audit: Audit[] };
function bind<T>(name: string, schema: Schema<T>): Model<T> {
    return (mongoose.models[name] as Model<T>) || mongoose.model<T>(name, schema);
}
export const Rounds = bind('SpotlightRound', daily);
export const Payments = bind('SpotlightPayment', pay);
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
