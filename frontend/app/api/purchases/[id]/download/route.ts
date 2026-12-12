import { NextResponse, type NextRequest } from 'next/server';
import sharp from 'sharp';
import connectToDatabase from '@/lib/mongodb';
import Purchase, { type IPurchase } from '@/models/Purchase';
import { renderCard } from '@/lib/cards/render';
import { loadUploadDataUrl } from '@/lib/uploads';
import { isPurchaseId, reconcile } from '@/lib/payments/purchases';
import { getUserIdFromRequest } from '@/lib/verifyFirebaseToken';
import { rateLimit } from '@/lib/ratelimit';
import { TTLCache } from '@/lib/cache';

export const runtime = 'nodejs';

const rendered = new TTLCache<Buffer>(24, 10 * 60 * 1000);

// The only place a clean (unwatermarked) card is ever produced: paid purchases, owner only
export async function GET(req: NextRequest, ctx: RouteContext<'/api/purchases/[id]/download'>) {
    const limited = rateLimit(req, 'purchase-download', 60, 60_000);
    if (limited) return limited;

    const userId = await getUserIdFromRequest(req);
    if (!userId) return NextResponse.json({ error: 'Please sign in to download.' }, { status: 401 });

    const { id } = await ctx.params;
    if (!isPurchaseId(id)) return NextResponse.json({ error: 'Card not found.' }, { status: 404 });
    const size = req.nextUrl.searchParams.get('size') === 'thumb' ? 'thumb' : 'full';

    try {
        await connectToDatabase();
        // Scoped to the owner: someone else's purchase id looks exactly like a missing one
        const p = await Purchase.findOne({ _id: id, userId }).lean<IPurchase>();
        if (!p) return NextResponse.json({ error: 'Card not found.' }, { status: 404 });

        let status = p.status;
        if (status === 'CREATED') status = await reconcile(p);
        if (status !== 'PAID') return NextResponse.json({ error: 'This card has not been paid for yet.' }, { status: 402 });

        const key = `${id}:${size}`;
        const image = await rendered.getOrLoad(key, async () => {
            const bgImage = p.config.uploadId ? await loadUploadDataUrl(p.config.uploadId) : null;
            if (p.config.uploadId && !bgImage) throw Error('Purchased background unavailable');
            const png = await renderCard(p.config, { stats: p.stats, bgImage }, false, p.rendererVersion);
            if (size === 'thumb') return sharp(png).resize({ width: 360 }).webp({ quality: 82 }).toBuffer();
            return sharp(png).png({ compressionLevel: 9 }).withMetadata({ density: 144 }).toBuffer();
        });

        if (size === 'full') {
            await Purchase.updateOne(
                { _id: p._id },
                { $inc: { downloads: 1 }, ...(p.deliveredAt ? {} : { $set: { deliveredAt: new Date() } }) },
            );
        }

        const name = `devrecap-${p.config.usernames.join('-vs-')}-${p.config.year}-${p.config.format}`.replace(
            /[^a-zA-Z0-9_-]/g,
            '',
        );
        return new NextResponse(new Uint8Array(image), {
            headers: {
                'Content-Type': size === 'thumb' ? 'image/webp' : 'image/png',
                'Content-Disposition': size === 'thumb' ? 'inline' : `attachment; filename="${name}.png"`,
                'Cache-Control': 'private, no-store',
            },
        });
    } catch (err) {
        console.error('[purchases/download] failed:', err);
        return NextResponse.json({ error: 'Could not prepare your card. Please try again.' }, { status: 500 });
    }
}
