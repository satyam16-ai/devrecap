import { NextResponse, type NextRequest } from 'next/server';
import sharp from 'sharp';
import { cardConfigSchema, defaultConfig } from '@/lib/cards/catalog';
import { loadInputs, renderCard } from '@/lib/cards/render';
import { SAMPLES, SAMPLE_WIDTHS, isSampleId } from '@/lib/cards/samples';
import { TTLCache } from '@/lib/cache';
import { rateLimit } from '@/lib/ratelimit';
import { currentYear } from '@/lib/stats/derive';
import { StatsError } from '@/lib/stats';

export const runtime = 'nodejs';

// Clean showcase cards for the landing, battle and Hall of Fame sections.
// Only the fixed ids in lib/cards/samples.ts are rendered, so nobody can use
// this route to get an unwatermarked card of their own.
// GET /api/cards/sample/theme-iron-tech?w=720

const fullCache = new TTLCache<Buffer>(64, 6 * 60 * 60 * 1000); // full-size PNG per sample and year
const sizedCache = new TTLCache<Buffer>(200, 6 * 60 * 60 * 1000); // resized WebP per width

async function renderSample(id: string, year: number): Promise<Buffer> {
    return fullCache.getOrLoad(`${id}:${year}`, async () => {
        if (!isSampleId(id)) throw new Error('Unknown sample');
        const s = SAMPLES[id];
        const config = cardConfigSchema.parse(
            defaultConfig({
                usernames: s.users,
                platform: s.platform,
                year,
                template: s.template,
                palette: s.palette,
                font: s.font,
                format: 'format' in s ? s.format : 'card',
            }),
        );
        return renderCard({ ...config, uploadId: null }, await loadInputs(config), false);
    });
}

export async function GET(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
    const limited = rateLimit(req, 'card-sample', 240, 60_000);
    if (limited) return limited;

    const { id } = await ctx.params;
    if (!isSampleId(id))
        return NextResponse.json({ error: 'Unknown sample.' }, { status: 404 });

    const asked = Number(req.nextUrl.searchParams.get('w'));
    const width = SAMPLE_WIDTHS.find((w) => w >= asked) ?? SAMPLE_WIDTHS[SAMPLE_WIDTHS.length - 1];
    const year = currentYear();

    try {
        const image = await sizedCache.getOrLoad(`${id}:${year}:${width}`, async () => {
            const png = await renderSample(id, year);
            return sharp(png).resize({ width }).webp({ quality: 84 }).toBuffer();
        });
        return new NextResponse(new Uint8Array(image), {
            headers: {
                'Content-Type': 'image/webp',
                'Cache-Control': 'public, max-age=3600, s-maxage=21600, stale-while-revalidate=86400',
            },
        });
    } catch (err) {
        if (err instanceof StatsError) return NextResponse.json({ error: err.message }, { status: err.status });
        console.error('[cards/sample] render failed:', err);
        return NextResponse.json({ error: 'Could not render this card.' }, { status: 500 });
    }
}
