import { NextResponse } from 'next/server';
import connectToDatabase from '@/lib/mongodb';
import { getUserFromRequest } from '@/lib/verifyFirebaseToken';
import { rateLimit } from '@/lib/ratelimit';
import { recordUser } from '@/lib/users';

export const runtime = 'nodejs';

// The browser calls this once per session after sign-in, so the admin users list stays current
export async function POST(req: Request) {
    const limited = rateLimit(req, 'me', 20, 60000);
    if (limited) return limited;
    const account = await getUserFromRequest(req);
    if (!account) return NextResponse.json({ error: 'Sign in to continue.' }, { status: 401 });
    try {
        await connectToDatabase();
        await recordUser(account);
        return NextResponse.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } });
    } catch (e) {
        console.error('[me] could not record sign-in', e);
        return NextResponse.json({ error: 'Temporary failure' }, { status: 500 });
    }
}
