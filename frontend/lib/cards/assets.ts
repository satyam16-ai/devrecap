import 'server-only';
import QRCode from 'qrcode';
import sharp from 'sharp';
import { TTLCache } from '@/lib/cache';

const avatarCache = new TTLCache<string | null>(500, 6 * 60 * 60 * 1000);

// Avatar as a small PNG data URL (Satori can't fetch remote images reliably). Null on failure.
export function avatarDataUrl(url: string | null | undefined): Promise<string | null> {
    if (!url) return Promise.resolve(null);
    return avatarCache.getOrLoad(url, async () => {
        try {
            const sized = url.includes('avatars.githubusercontent.com') ? `${url}${url.includes('?') ? '&' : '?'}s=240` : url;
            const res = await fetch(sized, { signal: AbortSignal.timeout(6000) });
            if (!res.ok) return null;
            const buf = Buffer.from(await res.arrayBuffer());
            const png = await sharp(buf).resize(240, 240, { fit: 'cover' }).png().toBuffer();
            return `data:image/png;base64,${png.toString('base64')}`;
        } catch {
            return null;
        }
    });
}

export interface QrData {
    size: number;
    path: string;
}

const qrCache = new TTLCache<QrData>(500, 24 * 60 * 60 * 1000);

// QR modules as a single SVG path (one unit per module, no quiet zone)
export function qrFor(text: string): QrData {
    const hit = qrCache.get(text);
    if (hit) return hit;
    const qr = QRCode.create(text, { errorCorrectionLevel: 'M' });
    const { size } = qr.modules;
    let path = '';
    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
            if (qr.modules.get(x, y)) path += `M${x} ${y}h1v1h-1z`;
        }
    }
    const data = { size, path };
    qrCache.set(text, data);
    return data;
}
