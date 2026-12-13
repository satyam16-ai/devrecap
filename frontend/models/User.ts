import mongoose, { Schema, type Model } from 'mongoose';

// Everyone who signs in, recorded on sign-in for the admin users list
export interface IUser {
    _id: string; // Firebase uid
    email?: string;
    name?: string;
    photo?: string;
    providers: string[];
    created?: Date; // when the Firebase account was made
    firstSeen: Date;
    lastSeen: Date;
    visits: number;
}

const UserSchema = new Schema<IUser>(
    {
        _id: String,
        email: String,
        name: String,
        photo: String,
        providers: [String],
        created: Date,
        firstSeen: Date,
        lastSeen: Date,
        visits: { type: Number, default: 0 },
    },
    { versionKey: false },
);
UserSchema.index({ lastSeen: -1 });
UserSchema.index({ firstSeen: -1 });

const User: Model<IUser> = (mongoose.models.User as Model<IUser>) || mongoose.model<IUser>('User', UserSchema);

export default User;
