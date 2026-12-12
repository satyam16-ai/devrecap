import { NextResponse, type NextRequest } from 'next/server';
import { replayProfiles, type ReplayProfile } from '@/lib/cards/replay';
import { currentYear } from '@/lib/stats/derive';
import { TTLCache } from '@/lib/cache';
import { rateLimit } from '@/lib/ratelimit';

export const runtime = 'nodejs';

// Data for the landing page replay: a fixed list of public profiles, never one the visitor picks.
// The browser fetches it, so the static landing page does not need GitHub access at build time.
const cache = new TTLCache<ReplayProfile[]>(4, 60 * 60 * 1000);

export async function GET(req: NextRequest) {
    const limited = rateLimit(req, 'replay', 120, 60_000);
    if (limited) return limited;

    const year = currentYear();
    const key = String(year);
    const profiles = await cache.getOrLoad(key, () => replayProfiles(year));
    if (!profiles.length) {
        // GitHub is unreachable: try again in a minute rather than on every visit
        cache.set(key, profiles, 60_000);
        return NextResponse.json({ profiles: [] }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
    }
    return NextResponse.json(
        { profiles },
        { headers: { 'Cache-Control': 'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400' } },
    );
}
