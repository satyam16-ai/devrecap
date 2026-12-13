import mongoose, { Schema, type Model, type Types } from 'mongoose';
import type { CardConfig } from '@/lib/cards/catalog';
import type { RecapStats } from '@/lib/stats/types';

export type PurchaseStatus = 'CREATED' | 'PAID' | 'FAILED';

// One HD card. The config and the stats are frozen when the order is created,
// so the paid card can't be swapped for another one and re-downloads match.
export interface IPurchase {
    _id: Types.ObjectId;
    userId: string;
    email?: string;
    kind: 'recap' | 'battle';
    rendererVersion?:3|4;
    config: CardConfig;
    stats: RecapStats[];
    amount: number; // paise
    currency: 'INR';
    paidVia: 'razorpay' | 'legacy-credit';
    razorpayOrderId?: string;
    razorpayPaymentId?: string;
    legacyTransactionId?: string;
    status: PurchaseStatus;
    paidAt?: Date;
    refunded?: number; // paise refunded through Razorpay
    refundedAt?: Date;
    deliveredAt?: Date;
    downloads: number;
    createdAt: Date;
    updatedAt: Date;
}

const PurchaseSchema = new Schema<IPurchase>(
    {
        userId: { type: String, required: true },
        email: { type: String },
        kind: { type: String, enum: ['recap', 'battle'], required: true },
        rendererVersion:{type:Number,enum:[3,4]},
        config: { type: Schema.Types.Mixed, required: true },
        stats: { type: Schema.Types.Mixed, required: true },
        amount: { type: Number, required: true },
        currency: { type: String, default: 'INR' },
        paidVia: { type: String, enum: ['razorpay', 'legacy-credit'], default: 'razorpay' },
        razorpayOrderId: { type: String, unique: true, sparse: true },
        razorpayPaymentId: { type: String },
        legacyTransactionId: { type: String },
        status: { type: String, enum: ['CREATED', 'PAID', 'FAILED'], default: 'CREATED' },
        paidAt: { type: Date },
        refunded: { type: Number },
        refundedAt: { type: Date },
        deliveredAt: { type: Date },
        downloads: { type: Number, default: 0 },
    },
    { timestamps: true, minimize: false },
);

PurchaseSchema.index({ userId: 1, createdAt: -1 });
PurchaseSchema.index({ userId: 1, status: 1 });
PurchaseSchema.index({ razorpayPaymentId: 1 }, { sparse: true });
PurchaseSchema.index({ createdAt: -1 });

const Purchase: Model<IPurchase> = (mongoose.models.Purchase as Model<IPurchase>) || mongoose.model<IPurchase>('Purchase', PurchaseSchema);

export default Purchase;
