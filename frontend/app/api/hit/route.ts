import { NextResponse } from 'next/server';
import connectToDatabase from '@/lib/mongodb';
import { clientIp, rateLimit } from '@/lib/ratelimit';
import { ADMIN_COOKIE, isAdminPath } from '@/lib/admin/access';
import { isBot, recordHit } from '@/lib/traffic';
import { SITE_URL } from '@/lib/site';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// The browser reports each page view here. It always answers 204, so nothing about the counting leaks out.
const done = () => new NextResponse(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });
const self = new URL(SITE_URL).hostname.replace(/^www\./, '');
const text = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : undefined);

export async function POST(req: Request) {
    if (rateLimit(req, 'hit', 60, 60_000)) return done();
    const ua = req.headers.get('user-agent') ?? '';
    if (isBot(ua)) return done();
    const origin = req.headers.get('origin');
    if (origin) {
        try {
            if (new URL(origin).hostname.replace(/^www\./, '') !== self) return done();
        } catch {
            return done();
        }
    }
    // A browser with the admin panel unlocked belongs to the owner: their own visits are not counted
    if (req.headers.get('cookie')?.includes(ADMIN_COOKIE + '=')) return done();
    let body: Record<string, unknown>;
    try {
        body = JSON.parse((await req.text()).slice(0, 2000));
    } catch {
        return done();
    }
    const path = text(body.p, 300) ?? '';
    if (!path.startsWith('/') || path.startsWith('/api/') || isAdminPath(path.split(/[/?#]/)[1] ?? '')) return done();
    try {
        await connectToDatabase();
        await recordHit({ path, referrer: text(body.r, 500), tag: text(body.s, 60), ua: ua.slice(0, 400), ip: clientIp(req), self });
    } catch (e) {
        console.error('[hit] not recorded', (e as Error).message);
    }
    return done();
}
