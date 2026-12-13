import { NextResponse } from 'next/server';
import connectToDatabase from '@/lib/mongodb';
import { getUserIdFromRequest } from '@/lib/verifyFirebaseToken';
import { rateLimit } from '@/lib/ratelimit';
import { currentOffer } from '@/lib/payments/offer';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// The current card price and how many launch places are left. Signed-in callers also learn if they hold one.
export async function GET(req: Request) {
    const limited = rateLimit(req, 'offer', 240, 60000);
    if (limited) return limited;
    const uid = req.headers.get('authorization') ? await getUserIdFromRequest(req) : null;
    try {
        await connectToDatabase();
        return NextResponse.json(await currentOffer(uid), { headers: { 'Cache-Control': 'private, no-store' } });
    } catch (e) {
        console.error('[offer] failed', e);
        return NextResponse.json({ error: 'Unavailable' }, { status: 503 });
    }
}
