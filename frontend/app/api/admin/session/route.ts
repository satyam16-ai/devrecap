import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getUserFromRequest } from '@/lib/verifyFirebaseToken';
import { rateLimit } from '@/lib/ratelimit';
import { isAdmin } from '@/lib/spotlight/service';
import { ADMIN_COOKIE, SESSION_HOURS, adminConfigured, checkPassword, sessionToken } from '@/lib/admin/access';
import { unlocked } from '@/lib/admin/session';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const json = (data: unknown, status = 200) =>
    NextResponse.json(data, { status, headers: { 'Cache-Control': 'private, no-store' } });
const Body = z.object({ password: z.string().min(1).max(200) });

// Wrong passwords from all addresses together: at most 20 an hour, then the unlock waits
let failures = { count: 0, resetAt: 0 };

async function admin(req: Request) {
    const user = await getUserFromRequest(req);
    if (!user) return { error: json({ error: 'Sign in to continue.' }, 401) };
    if (!isAdmin(user.uid)) return { error: json({ error: 'This account is not an administrator.' }, 403) };
    if (!adminConfigured()) return { error: json({ error: 'Admin access is not set up on this server.' }, 503) };
    return { uid: user.uid };
}

// Is this browser unlocked?
export async function GET(req: Request) {
    const a = await admin(req);
    if (a.error) return a.error;
    return json({ unlocked: await unlocked(a.uid) });
}

// Unlock with the admin password
export async function POST(req: Request) {
    const limited = rateLimit(req, 'admin-unlock', 5, 15 * 60_000);
    if (limited) return limited;
    const a = await admin(req);
    if (a.error) return a.error;
    const now = Date.now();
    if (failures.resetAt <= now) failures = { count: 0, resetAt: now + 3_600_000 };
    if (failures.count >= 20) return json({ error: 'Too many wrong passwords. Try again in an hour.' }, 429);
    const body = Body.safeParse(await req.json().catch(() => null));
    if (!body.success || !checkPassword(body.data.password)) {
        failures.count++;
        await new Promise((r) => setTimeout(r, 600));
        return json({ error: 'Wrong password.' }, 401);
    }
    const res = json({ ok: true });
    res.cookies.set(ADMIN_COOKIE, sessionToken(a.uid, now), {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict',
        path: '/',
        maxAge: SESSION_HOURS * 3600,
    });
    return res;
}

// Lock again
export async function DELETE() {
    const res = json({ ok: true });
    res.cookies.set(ADMIN_COOKIE, '', { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'strict', path: '/', maxAge: 0 });
    return res;
}
