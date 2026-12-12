import mongoose, { Schema, type Model } from 'mongoose';

// A background photo for a card. Stored already re-encoded (JPEG, size-capped).
// Unused uploads expire after 24h via the TTL index; attaching one to a purchase
// clears expiresAt so the paid card can always be rendered again.
export interface IUpload {
    _id: string; // random UUID, also the public id
    data: Buffer;
    contentType: string;
    width: number;
    height: number;
    bytes: number;
    ip: string;
    expiresAt: Date | null;
    createdAt: Date;
}

const UploadSchema = new Schema<IUpload>(
    {
        _id: { type: String, required: true },
        data: { type: Buffer, required: true },
        contentType: { type: String, required: true },
        width: { type: Number, required: true },
        height: { type: Number, required: true },
        bytes: { type: Number, required: true },
        ip: { type: String, required: true },
        expiresAt: { type: Date, default: () => new Date(Date.now() + 24 * 60 * 60 * 1000) },
    },
    { timestamps: { createdAt: true, updatedAt: false }, _id: false },
);

UploadSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const Upload: Model<IUpload> = (mongoose.models.Upload as Model<IUpload>) || mongoose.model<IUpload>('Upload', UploadSchema);

export default Upload;
