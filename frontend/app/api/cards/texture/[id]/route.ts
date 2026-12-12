import { NextResponse, type NextRequest } from 'next/server';
import sharp from 'sharp';
import { TEXTURES, paletteById, type PatternId } from '@/lib/cards/catalog';
import { patternSvg } from '@/lib/cards/patterns';
import { TTLCache } from '@/lib/cache';
import { rateLimit } from '@/lib/ratelimit';

export const runtime = 'nodejs';

// Texture swatches for the studio: the background art alone, in the chosen colours.
// No card content, no user data. GET /api/cards/texture/lightning?c=thunder
const W = 1080;
const H = 1350;
const OUT = 240;
const cache = new TTLCache<Buffer>(600, 24 * 60 * 60 * 1000);

function swatch(id: PatternId, paletteId: string): string {
    const theme = paletteById(paletteId);
    const p = { ...theme, pattern: id };
    const art = patternSvg(p, W, H);
    const glow = `<circle cx="${W * 0.9}" cy="${H * 0.1}" r="${W * 0.6}" fill="url(#tx-glow)"/>`;
    return (
        `<svg xmlns="http://www.w3.org/2000/svg" width="${OUT}" height="${(OUT * H) / W}" viewBox="0 0 ${W} ${H}">` +
        `<defs><linearGradient id="tx-bg" x1="0" y1="0" x2="0.55" y2="1"><stop offset="0" stop-color="${p.bg[0]}"/><stop offset="1" stop-color="${p.bg[1]}"/></linearGradient>` +
        `<radialGradient id="tx-glow"><stop offset="0" stop-color="${p.accent}" stop-opacity="0.16"/><stop offset="1" stop-color="${p.accent}" stop-opacity="0"/></radialGradient></defs>` +
        `<rect width="${W}" height="${H}" fill="url(#tx-bg)"/>` +
        (art ?? glow) +
        `</svg>`
    );
}

export async function GET(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
    const limited = rateLimit(req, 'card-texture', 400, 60_000);
    if (limited) return limited;

    const { id } = await ctx.params;
    const texture = TEXTURES.find((t) => t.id === id);
    if (!texture) return NextResponse.json({ error: 'Unknown texture.' }, { status: 404 });
    const palette = paletteById(req.nextUrl.searchParams.get('c') ?? '');

    try {
        const image = await cache.getOrLoad(`${texture.id}:${palette.id}`, () =>
            sharp(Buffer.from(swatch(texture.id, palette.id)))
                .webp({ quality: 80 })
                .toBuffer(),
        );
        return new NextResponse(new Uint8Array(image), {
            headers: { 'Content-Type': 'image/webp', 'Cache-Control': 'public, max-age=86400, immutable' },
        });
    } catch (err) {
        console.error('[cards/texture] render failed:', err);
        return NextResponse.json({ error: 'Could not draw this texture.' }, { status: 500 });
    }
}
