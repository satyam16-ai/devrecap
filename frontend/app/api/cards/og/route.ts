import { NextResponse, type NextRequest } from 'next/server';
import { cardConfigSchema, defaultConfig } from '@/lib/cards/catalog';
import { loadInputs, renderPreview } from '@/lib/cards/render';
import { rateLimit } from '@/lib/ratelimit';
import { currentYear } from '@/lib/stats/derive';
import { StatsError } from '@/lib/stats';

export const runtime = 'nodejs';

// Watermarked sample cards for the landing page, Hall of Fame and share-page OG images.
// GET /api/cards/og?u=gaearon[,leerob]&p=github&t=pulse&c=volt&f=geist&y=2026&fmt=card
export async function GET(req: NextRequest) {
    const limited = rateLimit(req, 'card-og', 120, 60_000);
    if (limited) return limited;

    const q = req.nextUrl.searchParams;
    const usernames = (q.get('u') ?? '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 2);
    if (!usernames.length) return NextResponse.json({ error: 'Missing username.' }, { status: 400 });

    const yearParam = Number(q.get('y'));
    const parsed = cardConfigSchema.safeParse(
        defaultConfig({
            usernames,
            platform: q.get('p') === 'leetcode' ? 'leetcode' : 'github',
            year: Number.isInteger(yearParam) && yearParam > 0 ? yearParam : currentYear(),
            template: q.get('t') ?? undefined,
            palette: q.get('c') ?? undefined,
            font: q.get('f') ?? undefined,
            format: q.get('fmt') === 'story' ? 'story' : 'card',
        }),
    );
    if (!parsed.success) return NextResponse.json({ error: 'Invalid card options.' }, { status: 400 });

    try {
        const config = { ...parsed.data, uploadId: null }; // samples never use uploads
        const image = await renderPreview(config, await loadInputs(config));
        return new NextResponse(new Uint8Array(image), {
            headers: {
                'Content-Type': 'image/webp',
                'Cache-Control': 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=86400',
            },
        });
    } catch (err) {
        if (err instanceof StatsError) return NextResponse.json({ error: err.message }, { status: err.status });
        console.error('[cards/og] render failed:', err);
        return NextResponse.json({ error: 'Could not render this card.' }, { status: 500 });
    }
}
