import 'server-only';
import connectToDatabase from '@/lib/mongodb';
import Upload from '@/models/Upload';
import { TTLCache } from '@/lib/cache';

const cache = new TTLCache<string | null>(50, 10 * 60 * 1000);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Background photo as a data URL for Satori, or null if it's gone / invalid
export function loadUploadDataUrl(id: string): Promise<string | null> {
    if (!UUID.test(id)) return Promise.resolve(null);
    return cache.getOrLoad(id, async () => {
        try {
            await connectToDatabase();
            const doc = await Upload.findById(id).select('data contentType').lean();
            if (!doc) return null;
            // lean() returns BSON Binary rather than a Buffer
            const raw = doc.data as unknown;
            const bytes = Buffer.isBuffer(raw) ? raw : Buffer.from((raw as { buffer: Uint8Array }).buffer);
            return `data:${doc.contentType};base64,${bytes.toString('base64')}`;
        } catch (err) {
            console.error('[uploads] load failed:', (err as Error).message);
            return null;
        }
    });
}

// Keep an upload forever once a paid card depends on it
export async function pinUpload(id: string | null | undefined): Promise<void> {
    if (!id || !UUID.test(id)) return;
    await connectToDatabase();
    await Upload.updateOne({ _id: id }, { $set: { expiresAt: null } });
}
