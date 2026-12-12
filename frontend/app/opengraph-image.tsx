import { ImageResponse } from 'next/og';
import { FONTS, paletteById } from '@/lib/cards/catalog';
import { fontsFor } from '@/lib/cards/fonts';
import { Mark } from '@/lib/cards/parts';

export const runtime = 'nodejs';
export const alt = 'DevRecap: your year in code, on one card';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

// Deterministic decorative heatmap (no network at build time)
function cells() {
    const out: number[] = [];
    let seed = 7;
    for (let i = 0; i < 20 * 7; i++) {
        seed = (seed * 1103515245 + 12345) % 2147483648;
        const r = seed / 2147483648;
        const col = Math.floor(i / 7);
        const lift = col / 20; // gets busier to the right
        out.push(r < 0.35 - lift * 0.25 ? 0 : Math.min(4, Math.ceil((r + lift) * 2.6)));
    }
    return out;
}

export default async function Image() {
    const fonts = await fontsFor(FONTS[0]);
    const volt = paletteById('volt');
    const ramp = ['#1C1C20', ...volt.heat];
    const grid = cells();
    const cell = 19;
    const gap = 5;

    return new ImageResponse(
        (
            <div style={{ width: 1200, height: 630, display: 'flex', backgroundColor: '#0A0A0B', color: '#F4F4EF', fontFamily: 'Geist', padding: 72, flexDirection: 'column', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                    <Mark size={44} palette={volt} />
                    <span style={{ fontSize: 34, fontWeight: 600, letterSpacing: -1 }}>devrecap</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 20, width: 560 }}>
                        <span style={{ fontSize: 76, fontWeight: 700, letterSpacing: -3.5, lineHeight: 1 }}>Your year in code, on one card.</span>
                        <span style={{ fontSize: 28, color: '#A1A1A8' }}>GitHub and LeetCode recaps. Free preview.</span>
                    </div>
                    <svg width={20 * (cell + gap)} height={7 * (cell + gap)}>
                        {grid.map((lvl, i) => (
                            <rect key={i} x={Math.floor(i / 7) * (cell + gap)} y={(i % 7) * (cell + gap)} width={cell} height={cell} rx={5} fill={ramp[lvl]} />
                        ))}
                    </svg>
                </div>
            </div>
        ),
        { ...size, fonts },
    );
}
