import { NextResponse, type NextRequest } from 'next/server';
import { randomUUID } from 'node:crypto';
import sharp, { type OutputInfo } from 'sharp';
import connectToDatabase from '@/lib/mongodb';
import Upload from '@/models/Upload';
import { clientIp, rateLimit } from '@/lib/ratelimit';

export const runtime = 'nodejs';

const MAX_BYTES = 4 * 1024 * 1024;
const TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);

// Background photo for a card. Re-encoded to JPEG (strips metadata, defuses odd files).
export async function POST(req: NextRequest) {
    const limited = rateLimit(req, 'upload', 10, 10 * 60_000);
    if (limited) return limited;

    const length = Number(req.headers.get('content-length') ?? 0);
    if (length > MAX_BYTES + 64 * 1024) return NextResponse.json({ error: 'Photos can be up to 4 MB.' }, { status: 413 });

    let file: File | null = null;
    try {
        const form = await req.formData();
        const f = form.get('file');
        file = f instanceof File ? f : null;
    } catch {
        return NextResponse.json({ error: 'Invalid upload.' }, { status: 400 });
    }
    if (!file) return NextResponse.json({ error: 'Choose a photo to upload.' }, { status: 400 });
    if (!TYPES.has(file.type)) return NextResponse.json({ error: 'Use a PNG, JPG or WebP photo.' }, { status: 415 });
    if (file.size > MAX_BYTES) return NextResponse.json({ error: 'Photos can be up to 4 MB.' }, { status: 413 });

    let out: { data: Buffer; info: OutputInfo };
    try {
        out = await sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 40_000_000 })
            .rotate()
            .resize({ width: 1440, height: 1920, fit: 'inside', withoutEnlargement: true })
            // baseline (not progressive) JPEG: the card renderer cannot decode progressive files
            .jpeg({ quality: 84, progressive: false, chromaSubsampling: '4:4:4' })
            .toBuffer({ resolveWithObject: true });
    } catch {
        return NextResponse.json({ error: "We couldn't read that image. Try another photo." }, { status: 422 });
    }

    try {
        await connectToDatabase();
        const id = randomUUID();
        await Upload.create({
            _id: id,
            data: out.data,
            contentType: 'image/jpeg',
            width: out.info.width,
            height: out.info.height,
            bytes: out.data.length,
            ip: clientIp(req),
        });
        return NextResponse.json({ id, width: out.info.width, height: out.info.height });
    } catch (err) {
        console.error('[uploads] save failed:', err);
        return NextResponse.json({ error: 'Uploads are not available right now.' }, { status: 503 });
    }
}
