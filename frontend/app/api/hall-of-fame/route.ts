import { NextResponse } from 'next/server';
import { fetchGitHubData, getGitHubToken } from '@/lib/services/github.service';
import { processGitHubStats } from '@/lib/utils/stats-processor';

// Legend configuration. `theme` must be an id from THEMES in lib/constants.ts
const LEGENDS = [
    { username: "torvalds", theme: "matrix" },
    { username: "gaearon", theme: "cotton_candy" },
    { username: "shadcn", theme: "monochrome" },
    { username: "leerob", theme: "midnight" }
];

const CACHE_TTL = 24 * 60 * 60 * 1000; // 24 hours
let cached: { data: unknown[]; timestamp: number } | null = null;

export const dynamic = 'force-dynamic';

export async function GET() {
    // Serve from memory so a self-hosted server doesn't call GitHub on every visit
    if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
        return NextResponse.json(cached.data, {
            headers: { 'Cache-Control': 'public, s-maxage=86400, stale-while-revalidate=86400', 'X-Cache-Status': 'HIT' }
        });
    }

    try {
        const token = getGitHubToken();

        const results = await Promise.all(LEGENDS.map(async (legend) => {
            try {
                const rawData = await fetchGitHubData(legend.username, token);
                const processedData = processGitHubStats(rawData);
                if (!processedData) return null;

                return {
                    ...processedData,
                    theme: legend.theme,
                    username: legend.username
                };
            } catch (error: any) {
                console.error(`Failed to fetch legend ${legend.username}:`, error?.message || error);
                return null;
            }
        }));

        const validResults = results.filter(r => r !== null);

        // Only cache a good response; an empty list (e.g. bad token) is retried next request
        if (validResults.length > 0) {
            cached = { data: validResults, timestamp: Date.now() };
            return NextResponse.json(validResults, {
                headers: { 'Cache-Control': 'public, s-maxage=86400, stale-while-revalidate=86400', 'X-Cache-Status': 'MISS' }
            });
        }

        // Serve stale data rather than nothing if GitHub is failing
        if (cached) return NextResponse.json(cached.data, { headers: { 'X-Cache-Status': 'STALE' } });

        return NextResponse.json([], { headers: { 'Cache-Control': 'no-store' } });

    } catch (error) {
        console.error('Hall of Fame API Error:', error);
        return NextResponse.json({ error: 'Failed to fetch Hall of Fame' }, { status: 500 });
    }
}
