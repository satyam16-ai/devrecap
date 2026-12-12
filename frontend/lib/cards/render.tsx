import 'server-only';
import { createHash } from 'node:crypto';
import { ImageResponse } from 'next/og';
import sharp from 'sharp';
import { TTLCache } from '@/lib/cache';
import { SITE_URL } from '@/lib/site';
import { getStats, type RecapStats } from '@/lib/stats';
import { CARD_SIZE, PREVIEW_WIDTH, fontById, paletteById, type CardConfig } from './catalog';
import { avatarDataUrl, qrFor } from './assets';
import { fontsFor } from './fonts';
import { Watermark, profileUrl, withSeriesColors, type TemplateProps } from './parts';
import { loadIcons } from './icons';
import { Collection } from './templates/collection';
import { collection } from './catalog';
import { mix } from './color';
import { Classic } from './templates/classic';
import { Pulse } from './templates/pulse';
import { Bento } from './templates/bento';
import { Terminal } from './templates/terminal';
import { Poster } from './templates/poster';
import { Versus } from './templates/versus';

const legacyTemplates: Record<string, (p: TemplateProps) => React.ReactElement> = {
    classic: Classic,
    pulse: Pulse,
    bento: Bento,
    terminal: Terminal,
    poster: Poster,
    versus: Versus,
};

// Persisted V3 identifiers stay bound to the original templates.
export function rendererVersion(config: CardConfig): 3 | 4 {
    return collection.some((t) => t.id === config.template) ? 4 : 3;
}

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
export async function renderCard(
    config: CardConfig,
    inputs: CardInputs,
    watermark: boolean,
    version: 3 | 4 = rendererVersion(config),
): Promise<Buffer> {
    const { width: w, height: h } = CARD_SIZE[config.format];
    const theme = paletteById(config.palette);
    const source = config.texture ? { ...theme, pattern: config.texture as typeof theme.pattern } : theme;
    const palette = config.accent
        ? {
              ...source,
              accent: config.accent,
              heat: source.heat.map((_, i) => mix(source.bg[0], config.accent!, 0.4 + 0.2 * i)) as typeof source.heat,
          }
        : source;
    const font = fontById(config.font);
    const Template = version === 4 ? Collection : (legacyTemplates[config.template] ?? Pulse);

    const [, avatars, fonts] = await Promise.all([
        loadIcons(),
        Promise.all(
            inputs.stats.map((s) =>
                config.show.avatar
                    ? s.avatarUrl?.startsWith('data:image/png;base64,')
                        ? s.avatarUrl
                        : avatarDataUrl(s.avatarUrl)
                    : Promise.resolve(null),
            ),
        ),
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
    const key = createHash('sha256')
        .update(JSON.stringify([config, !!inputs.bgImage, inputs.stats]))
        .digest('hex');
    return previewCache.getOrLoad(key, async () => {
        const png = await renderCard(config, inputs, true);
        return sharp(png).resize({ width: PREVIEW_WIDTH }).webp({ quality: 80 }).toBuffer();
    });
}
