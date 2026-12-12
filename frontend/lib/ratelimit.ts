import { NextResponse } from 'next/server';

// Fixed-window rate limit per client IP, kept in memory (one VPS process).
const buckets = new Map<string, { count: number; resetAt: number }>();

export function clientIp(req: Request): string {
    // Caddy sets X-Forwarded-For; the first entry is the real client
    const forwarded = req.headers.get('x-forwarded-for');
    if (forwarded) return forwarded.split(',')[0].trim();
    return req.headers.get('x-real-ip') ?? 'local';
}

// Returns a 429 response when the caller is over the limit, otherwise null
export function rateLimit(req: Request, name: string, limit: number, windowMs: number): NextResponse | null {
    const key = `${name}:${clientIp(req)}`;
    const now = Date.now();
    const bucket = buckets.get(key);

    if (!bucket || bucket.resetAt <= now) {
        buckets.set(key, { count: 1, resetAt: now + windowMs });
        if (buckets.size > 10_000) sweep(now);
        return null;
    }

    bucket.count++;
    if (bucket.count > limit) {
        const retryAfter = Math.ceil((bucket.resetAt - now) / 1000);
        return NextResponse.json(
            { error: 'Too many requests. Please slow down and try again in a moment.' },
            { status: 429, headers: { 'Retry-After': String(retryAfter) } }
        );
    }
    return null;
}

function sweep(now: number) {
    for (const [key, bucket] of buckets) {
        if (bucket.resetAt <= now) buckets.delete(key);
    }
}
