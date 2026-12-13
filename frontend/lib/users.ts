import 'server-only';
import User from '@/models/User';
import type { Account } from '@/lib/verifyFirebaseToken';

// Called once per browser session after sign-in, so the admin page can list every account
export async function recordUser(a: Account, now = new Date()) {
    await User.updateOne(
        { _id: a.uid },
        {
            $set: {
                lastSeen: now,
                providers: a.providers,
                ...(a.email ? { email: a.email } : {}),
                ...(a.name ? { name: a.name } : {}),
                ...(a.photo ? { photo: a.photo } : {}),
                ...(a.created ? { created: new Date(a.created) } : {}),
            },
            $setOnInsert: { firstSeen: now },
            $inc: { visits: 1 },
        },
        { upsert: true },
    );
}
