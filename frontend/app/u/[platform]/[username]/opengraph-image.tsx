/* eslint-disable @next/next/no-img-element -- Satori renders plain <img> */
import { ImageResponse } from 'next/og';
import sharp from 'sharp';
import { defaultConfig, FONTS } from '@/lib/cards/catalog';
import { fontsFor } from '@/lib/cards/fonts';
import { renderPreview } from '@/lib/cards/render';
import { Mark } from '@/lib/cards/parts';
import { paletteById } from '@/lib/cards/catalog';
import { getStats, type Platform } from '@/lib/stats';

export const runtime = 'nodejs';
export const alt = 'DevRecap card preview';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

// Social preview for a share page: the watermarked card next to the headline numbers
export default async function Image({ params }: { params: Promise<{ platform: string; username: string }> }) {
    const { platform, username } = await params;
    const fonts = await fontsFor(FONTS[0]);
    const volt = paletteById('volt');

    let card: string | null = null;
    let headline = 'Your year in code, on one card.';
    let sub = 'devrecap.site';
    try {
        const p: Platform = platform === 'leetcode' ? 'leetcode' : 'github';
        const stats = await getStats(p, decodeURIComponent(username));
        const config = defaultConfig({
            usernames: [stats.username],
            template: 'classic',
            palette: 'iron-tech',
            font: 'geist',
            platform: p,
            year: stats.year,
        });
        const webp = await renderPreview(config, { stats: [stats], bgImage: null });
        const png = await sharp(webp).resize({ height: 560 }).png().toBuffer();
        card = `data:image/png;base64,${png.toString('base64')}`;
        headline = `${stats.name || stats.username}'s ${stats.year}`;
        sub = `${stats.total.toLocaleString('en-US')} ${stats.totalLabel} on ${p === 'leetcode' ? 'LeetCode' : 'GitHub'}`;
    } catch {
        // fall back to the generic brand image
    }

    return new ImageResponse(
        <div
            style={{
                width: 1200,
                height: 630,
                display: 'flex',
                backgroundColor: '#0A0A0B',
                color: '#F4F4EF',
                fontFamily: 'Geist',
            }}
        >
            <div
                style={{
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    padding: 64,
                    width: card ? 700 : 1200,
                }}
            >
                <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                    <Mark size={40} palette={volt} />
                    <span style={{ fontSize: 30, fontWeight: 600, letterSpacing: -1 }}>devrecap</span>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
                    <span style={{ fontSize: 68, fontWeight: 700, letterSpacing: -3, lineHeight: 1.02 }}>{headline}</span>
                    <span style={{ fontSize: 32, color: '#A1A1A8' }}>{sub}</span>
                </div>
                <span style={{ fontFamily: 'Geist Mono', fontSize: 22, color: '#D4FF3A' }}>Make yours at devrecap.site</span>
            </div>
            {card ? (
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 500 }}>
                    <img src={card} height={560} width={448} style={{ borderRadius: 16 }} alt="" />
                </div>
            ) : null}
        </div>,
        { ...size, fonts },
    );
}
