import { NextResponse } from 'next/server';
import { z } from 'zod';
import connectToDatabase from '@/lib/mongodb';
import { getUserFromRequest } from '@/lib/verifyFirebaseToken';
import { rateLimit } from '@/lib/ratelimit';
import { isAdmin } from '@/lib/spotlight/service';
import { overview, payments, users, toCsv } from '@/lib/admin/data';
import { unlocked } from '@/lib/admin/session';
import { traffic } from '@/lib/traffic';
import { payStatuses, payTypes, trafficRanges } from '@/lib/admin/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const json = (data: unknown, status = 200) =>
    NextResponse.json(data, { status, headers: { 'Cache-Control': 'private, no-store' } });

const Query = z.object({
    view: z.enum(['overview', 'payments', 'users', 'traffic']),
    range: z.enum(trafficRanges).default('week'),
    type: z.enum(payTypes).default('all'),
    status: z.enum(payStatuses).default('all'),
    q: z.string().max(100).default(''),
    before: z.coerce.number().int().positive().optional(),
    paying: z.enum(['0', '1']).default('0'),
    format: z.enum(['json', 'csv']).default('json'),
});

export async function GET(req: Request) {
    const limited = rateLimit(req, 'admin', 90, 60000);
    if (limited) return limited;
    const user = await getUserFromRequest(req);
    if (!user) return json({ error: 'Sign in to continue.' }, 401);
    if (!isAdmin(user.uid)) return json({ error: 'This account is not an administrator.' }, 403);
    if (!(await unlocked(user.uid))) return json({ error: 'Enter the admin password.', locked: true }, 401);
    const parsed = Query.safeParse(Object.fromEntries(new URL(req.url).searchParams));
    if (!parsed.success) return json({ error: 'Invalid request.' }, 400);
    const p = parsed.data;
    try {
        await connectToDatabase();
        if (p.view === 'overview') return json(await overview());
        if (p.view === 'traffic') return json(await traffic(p.range));
        if (p.view === 'users') return json(await users({ q: p.q, paying: p.paying === '1', before: p.before, limit: 50 }));
        if (p.format === 'csv') {
            const { rows } = await payments({ type: p.type, status: p.status, q: p.q, limit: 5000 });
            return new Response(toCsv(rows), {
                headers: {
                    'Content-Type': 'text/csv; charset=utf-8',
                    'Content-Disposition': 'attachment; filename="devrecap-payments.csv"',
                    'Cache-Control': 'private, no-store',
                },
            });
        }
        return json(await payments({ type: p.type, status: p.status, q: p.q, before: p.before, limit: 50 }));
    } catch (e) {
        console.error('[admin] request failed', e);
        return json({ error: 'Could not load this view. Try again.' }, 500);
    }
}
