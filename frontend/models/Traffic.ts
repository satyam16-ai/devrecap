import mongoose, { Schema, type Model } from 'mongoose';

// Visitor counts for the admin panel. Only daily totals are kept: no cookies, no IP addresses.
export type TrafficKind = 'views' | 'visitors' | 'page' | 'source' | 'device';

// One running total per day, kind and key, e.g. "2026-12-13|source|X"
export interface ITrafficCount {
    _id: string;
    day: string; // YYYY-MM-DD in India time
    kind: TrafficKind;
    key: string;
    n: number;
}

// One row per visitor per day, named by a salted hash that changes daily. Deleted two days after the last visit.
export interface ITrafficSeen {
    _id: string;
    first: Date;
    last: Date;
}

const CountSchema = new Schema<ITrafficCount>(
    { _id: String, day: String, kind: String, key: String, n: { type: Number, default: 0 } },
    { versionKey: false, collection: 'traffic' },
);
CountSchema.index({ kind: 1, day: 1 });

const SeenSchema = new Schema<ITrafficSeen>({ _id: String, first: Date, last: Date }, { versionKey: false, collection: 'traffic_seen' });
SeenSchema.index({ last: 1 }, { expireAfterSeconds: 2 * 86_400 });

export const TrafficCount: Model<ITrafficCount> =
    (mongoose.models.TrafficCount as Model<ITrafficCount>) || mongoose.model<ITrafficCount>('TrafficCount', CountSchema);
export const TrafficSeen: Model<ITrafficSeen> =
    (mongoose.models.TrafficSeen as Model<ITrafficSeen>) || mongoose.model<ITrafficSeen>('TrafficSeen', SeenSchema);
