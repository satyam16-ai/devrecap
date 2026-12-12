import { example } from '@/lib/cards/showcase';
import { NextResponse, type NextRequest } from 'next/server';
import { cardConfigSchema } from '@/lib/cards/catalog';
import { loadInputs, renderPreview } from '@/lib/cards/render';
import { loadUploadDataUrl } from '@/lib/uploads';
import { rateLimit } from '@/lib/ratelimit';
import { StatsError } from '@/lib/stats';

export const runtime = 'nodejs';

// Studio preview: always watermarked and downscaled. The clean card is only
// produced by /api/purchases/[id]/download after a verified payment.
export async function POST(req: NextRequest) {
    const limited = rateLimit(req, 'card-preview', 40, 60_000);
    if (limited) return limited;

    let body: unknown;
    try {
        body = await req.json();
    } catch {
        return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
    }

    const parsed = cardConfigSchema.safeParse((body as { config?: unknown })?.config);
    if (!parsed.success) {
        return NextResponse.json({ error: parsed.error.issues[0]?.message ?? 'Invalid card options.' }, { status: 400 });
    }

    try {
        const config = parsed.data;
        const inputs =
            (body as { example?: boolean }).example === true
                ? {
                      stats: await Promise.all(config.usernames.map((_, i) => example(config.year, i, config.platform))),
                      bgImage: config.uploadId ? await loadUploadDataUrl(config.uploadId) : null,
                  }
                : await loadInputs(config, loadUploadDataUrl);
        if (config.uploadId && !inputs.bgImage)
            return NextResponse.json({ error: 'This upload expired. Remove the photo or upload it again.' }, { status: 410 });
        const image = await renderPreview(config, inputs);
        return new NextResponse(new Uint8Array(image), {
            headers: { 'Content-Type': 'image/webp', 'Cache-Control': 'private, no-store' },
        });
    } catch (err) {
        if (err instanceof StatsError) return NextResponse.json({ error: err.message }, { status: err.status });
        console.error('[cards/preview] render failed:', err);
        return NextResponse.json({ error: 'Could not render this card. Please try again.' }, { status: 500 });
    }
}
