import { NextRequest, NextResponse } from 'next/server';
import { getStats, StatsError, type Platform } from '@/lib/stats';
import { rateLimit } from '@/lib/ratelimit';

export async function GET(request: NextRequest) {
    const limited = rateLimit(request, 'stats', 60, 60_000);
    if (limited) return limited;

    const params = request.nextUrl.searchParams;
    const username = params.get('username')?.trim() ?? '';
    const platform: Platform = params.get('platform') === 'leetcode' ? 'leetcode' : 'github';
    const yearParam = params.get('year');
    const year = yearParam ? Number(yearParam) : undefined;

    if (!username) {
        return NextResponse.json({ error: 'Enter a username.' }, { status: 400 });
    }

    try {
        const stats = await getStats(platform, username, year);
        return NextResponse.json(stats, {
            headers: { 'Cache-Control': 'public, max-age=300, s-maxage=3600' },
        });
    } catch (error) {
        if (error instanceof StatsError) {
            return NextResponse.json({ error: error.message }, { status: error.status });
        }
        console.error('Stats error:', error);
        return NextResponse.json({ error: 'Something went wrong. Please try again.' }, { status: 500 });
    }
}
