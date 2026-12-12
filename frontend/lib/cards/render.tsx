import 'server-only';
import { ImageResponse } from 'next/og';
import sharp from 'sharp';
import { TTLCache } from '@/lib/cache';
import { SITE_URL } from '@/lib/site';
import { getStats, type RecapStats } from '@/lib/stats';
import { CARD_SIZE, PREVIEW_WIDTH, fontById, paletteById, type CardConfig } from './catalog';
import { avatarDataUrl, qrFor } from './assets';
import { fontsFor } from './fonts';
import { Watermark, profileUrl, withSeriesColors, type TemplateProps } from './parts';
import { Pulse } from './templates/pulse';
import { Bento } from './templates/bento';
import { Terminal } from './templates/terminal';
import { Poster } from './templates/poster';
import { Versus } from './templates/versus';

const TEMPLATES: Record<string, (p: TemplateProps) => React.ReactElement> = {
    pulse: Pulse,
    bento: Bento,
    terminal: Terminal,
    poster: Poster,
    versus: Versus,
};

export interface CardInputs {
    stats: RecapStats[];
    bgImage: string | null;
}

// Everything a card needs, fetched on the server. Stats are never taken from the client.
export async function loadInputs(config: CardConfig, loadUpload?: (id: string) => Promise<string | null>): Promise<CardInputs> {
    const [stats, bgImage] = await Promise.all([
        Promise.all(config.usernames.map((u) => getStats(config.platform, u, config.year))),
        config.uploadId && loadUpload ? loadUpload(config.uploadId) : Promise.resolve(null),
    ]);
    return { stats, bgImage };
}

// Full-size PNG. `watermark` must be true for anything served before payment.
export async function renderCard(config: CardConfig, inputs: CardInputs, watermark: boolean): Promise<Buffer> {
    const { width: w, height: h } = CARD_SIZE[config.format];
    const palette = paletteById(config.palette);
    const font = fontById(config.font);
    const Template = TEMPLATES[config.template] ?? Pulse;

    const [avatars, fonts] = await Promise.all([
        Promise.all(inputs.stats.map((s) => (config.show.avatar ? avatarDataUrl(s.avatarUrl) : Promise.resolve(null)))),
        fontsFor(font),
    ]);
    const qr = config.show.qr ? qrFor(config.qrTarget === 'devrecap' ? SITE_URL : profileUrl(inputs.stats[0])) : null;

    const props: TemplateProps = {
        w,
        h,
        story: config.format === 'story',
        config,
        palette,
        font,
        stats: inputs.stats.map((s) => withSeriesColors(s, palette)),
        avatars,
        qr,
        bgImage: inputs.bgImage,
    };

    const element = (
        <div style={{ display: 'flex', position: 'relative', width: w, height: h }}>
            <Template {...props} />
            {watermark ? <Watermark w={w} h={h} palette={palette} /> : null}
        </div>
    );

    const res = new ImageResponse(element, { width: w, height: h, fonts });
    return Buffer.from(await res.arrayBuffer());
}

// Watermarked, downscaled WebP for previews. Cached briefly per exact config + data.
const previewCache = new TTLCache<Buffer>(200, 60 * 60 * 1000);

export async function renderPreview(config: CardConfig, inputs: CardInputs): Promise<Buffer> {
    const key = JSON.stringify([config, inputs.stats.map((s) => [s.platform, s.username, s.year, s.total, s.currentStreak])]);
    return previewCache.getOrLoad(key, async () => {
        const png = await renderCard(config, inputs, true);
        return sharp(png).resize({ width: PREVIEW_WIDTH }).webp({ quality: 80 }).toBuffer();
    });
}
