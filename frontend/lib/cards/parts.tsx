/* eslint-disable @next/next/no-img-element -- Satori renders plain <img>, not next/image */
import type { CSSProperties, ReactNode } from 'react';
import type { CardConfig, FontOption, Palette } from './catalog';
import type { QrData } from './assets';
import type { BreakdownItem, DayCell, RecapStats } from '@/lib/stats/types';
import { MONTHS } from '@/lib/stats/derive';
import { alpha, mix } from './color';
import { patternDataUrl } from './patterns';

// Everything a template needs. Sizes are in final pixels (1080 wide).
export interface TemplateProps {
    w: number;
    h: number;
    story: boolean;
    config: CardConfig;
    palette: Palette;
    font: FontOption;
    stats: RecapStats[];
    avatars: (string | null)[];
    qr: QrData | null;
    bgImage: string | null;
}

// ---------- text helpers ----------

// Glyphs our bundled fonts cover (Basic Latin, Latin-1, Latin Extended-A/B, general punctuation)
const SAFE = /[^ -~ -ɏ‘-‟…•]/g;
export const safeText = (s: string | null | undefined) => (s ?? '').replace(SAFE, '').replace(/\s+/g, ' ').trim();

export function displayName(s: RecapStats): string {
    const name = safeText(s.name);
    return name.length >= 2 ? name : s.username;
}

export const fmt = (n: number) => Math.round(n).toLocaleString('en-US');
export const fmtCompact = (n: number) =>
    n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M` : n >= 100_000 ? `${Math.round(n / 1000)}k` : fmt(n);

export const pct = (share: number) => (share > 0 && share < 0.01 ? '<1%' : `${Math.round(share * 100)}%`);

// Categorical slots from the dataviz reference palette, adjacent-pair validated in both modes.
// Languages get slots in rank order; LeetCode keeps its validated Easy/Medium/Hard colours.
const SERIES = {
    dark: ['#338CED', '#E76624', '#00A888', '#D28E05', '#E24D8B'],
    light: ['#257DE0', '#F47230', '#00B894', '#F2A600', '#EE7FAC'],
};

export function withSeriesColors(s: RecapStats, palette: Palette): RecapStats {
    if (s.platform === 'leetcode') return s;
    const slots = SERIES[palette.mode];
    return { ...s, breakdown: s.breakdown.slice(0, slots.length).map((b, i) => ({ ...b, color: slots[i] })) };
}

export const monthName = (m: number | undefined | null) => (m == null ? '-' : MONTHS[m]);
export const shortMonth = (m: number) => MONTHS[m].slice(0, 3);

export function dayLabel(date: string) {
    const d = new Date(`${date}T00:00:00Z`);
    return `${shortMonth(d.getUTCMonth())} ${d.getUTCDate()}`;
}

export interface Tile {
    label: string;
    value: string;
    unit?: string;
}

// The stat tiles a card shows, most interesting first
export function pickTiles(s: RecapStats, count: number): Tile[] {
    const tiles: Tile[] = [
        { label: 'Longest streak', value: fmt(s.longestStreak), unit: s.longestStreak === 1 ? 'day' : 'days' },
        { label: 'Active days', value: fmt(s.activeDays) },
        { label: 'Best month', value: s.busiestMonth ? shortMonth(s.busiestMonth.month) : '-' },
    ];
    for (const h of s.highlights) {
        if (h.value <= 0) continue;
        tiles.push({ label: h.label, value: h.format === 'rank' ? `#${fmtCompact(h.value)}` : fmtCompact(h.value) });
    }
    return tiles.slice(0, count);
}

// ---------- background ----------

// photo: 0-100, how strongly an uploaded photo shows through. Undefined keeps the
// original heavy dimming, so cards bought before the setting existed look the same.
function photoVeil(palette: Palette, photo?: number): string {
    if (photo === undefined) return `linear-gradient(180deg, ${alpha(palette.bg[0], 0.72)} 0%, ${alpha(palette.bg[0], 0.86)} 45%, ${alpha(palette.bg[1], 0.94)} 100%)`;
    const t = Math.min(100, Math.max(0, photo)) / 100;
    const at = (from: number, to: number) => +(from + (to - from) * t).toFixed(3);
    return `linear-gradient(180deg, ${alpha(palette.bg[0], at(0.9, 0.3))} 0%, ${alpha(palette.bg[0], at(0.93, 0.5))} 45%, ${alpha(palette.bg[1], at(0.97, 0.86))} 100%)`;
}

export function Background({ palette, w, h, bgImage, photo }: { palette: Palette; w: number; h: number; bgImage: string | null; photo?: number }) {
    const art = bgImage ? null : patternDataUrl(palette, w, h);
    return (
        <div style={{ position: 'absolute', left: 0, top: 0, width: w, height: h, display: 'flex' }}>
            <div
                style={{
                    position: 'absolute',
                    left: 0,
                    top: 0,
                    width: w,
                    height: h,
                    backgroundImage: `linear-gradient(160deg, ${palette.bg[0]} 0%, ${palette.bg[1]} 100%)`,
                }}
            />
            {bgImage ? (
                <>
                    <img src={bgImage} width={w} height={h} style={{ position: 'absolute', left: 0, top: 0, width: w, height: h, objectFit: 'cover' }} alt="" />
                    <div
                        style={{
                            position: 'absolute',
                            left: 0,
                            top: 0,
                            width: w,
                            height: h,
                            backgroundImage: photoVeil(palette, photo),
                        }}
                    />
                </>
            ) : art ? (
                <img src={art} width={w} height={h} style={{ position: 'absolute', left: 0, top: 0, width: w, height: h }} alt="" />
            ) : (
                <div
                    style={{
                        position: 'absolute',
                        left: w * 0.35,
                        top: -h * 0.35,
                        width: w * 1.1,
                        height: w * 1.1,
                        borderRadius: w,
                        backgroundImage: `radial-gradient(circle, ${alpha(palette.accent, palette.mode === 'light' ? 0.1 : 0.13)} 0%, ${alpha(palette.accent, 0)} 65%)`,
                    }}
                />
            )}
        </div>
    );
}

// ---------- classic-card stats (derived, so saved purchases need no new fields) ----------

// Share of the year's days so far with any activity, 0-100
export function consistencyScore(s: RecapStats): number {
    const elapsed = s.days.filter((d) => !d.future).length;
    return elapsed > 0 ? Math.round((s.activeDays / elapsed) * 100) : 0;
}

export function rankFor(consistency: number): string {
    if (consistency > 85) return 'Diamond';
    if (consistency > 70) return 'Platinum';
    if (consistency > 50) return 'Gold';
    if (consistency > 25) return 'Silver';
    return 'Bronze';
}

// One generated line about the developer, in the spirit of the original "smart bio"
export function smartBio(s: RecapStats, consistency: number): string {
    if (s.platform === 'leetcode') {
        if (consistency > 50) return 'A problem solver with unstoppable momentum.';
        return s.total > 0 ? 'Solving problems, one day at a time.' : 'Warming up for the next contest.';
    }
    const lang = safeText(s.breakdown[0]?.label);
    if (!lang) return consistency > 50 ? 'A builder with unstoppable momentum.' : 'A developer building cool things.';
    if (consistency > 85) return `A dedicated ${lang} master operating at peak performance.`;
    const a = /^[AEIOU]/i.test(lang) ? 'An' : 'A';
    return consistency > 50 ? `${a} ${lang} enthusiast with unstoppable momentum.` : `${a} ${lang} enthusiast building cool things.`;
}

// ---------- heatmap ----------

function thresholds(days: DayCell[]): [number, number, number] {
    const counts = days.filter((d) => !d.future && d.count > 0).map((d) => d.count).sort((a, b) => a - b);
    if (!counts.length) return [1, 2, 3];
    const q = (p: number) => counts[Math.min(counts.length - 1, Math.floor(p * counts.length))];
    return [q(0.25), q(0.5), q(0.75)];
}

export function heatLevel(count: number, t: [number, number, number]): number {
    if (count <= 0) return 0;
    if (count <= t[0]) return 1;
    if (count <= t[1]) return 2;
    if (count <= t[2]) return 3;
    return 4;
}

export function heatColors(palette: Palette, ramp?: [string, string, string, string]) {
    const base = palette.bg[0];
    return {
        empty: mix(base, palette.text, palette.mode === 'light' ? 0.08 : 0.1),
        future: mix(base, palette.text, palette.mode === 'light' ? 0.035 : 0.045),
        levels: ramp ?? palette.heat,
    };
}

interface HeatmapProps {
    days: DayCell[];
    palette: Palette;
    width: number;
    gap?: number;
    months?: boolean;
    monthColor?: string;
    monthSize?: number;
    ramp?: [string, string, string, string];
    // thresholds computed over the full year, so split halves share one scale
    scale?: [number, number, number];
}

export function Heatmap({ days, palette, width, gap = 4, months = true, monthColor, monthSize = 18, ramp, scale }: HeatmapProps) {
    if (!days.length) return null;
    const offset = new Date(`${days[0].date}T00:00:00Z`).getUTCDay();
    const weeks = Math.ceil((offset + days.length) / 7);
    const cell = (width - (weeks - 1) * gap) / weeks;
    const height = 7 * cell + 6 * gap;
    const t = scale ?? thresholds(days);
    const colors = heatColors(palette, ramp);
    const r = Math.max(1.5, cell * 0.22);

    const labels: { x: number; text: string }[] = [];
    days.forEach((d, i) => {
        if (d.date.endsWith('-01')) {
            const col = Math.floor((offset + i) / 7);
            labels.push({ x: col * (cell + gap), text: shortMonth(Number(d.date.slice(5, 7)) - 1) });
        }
    });

    return (
        <div style={{ display: 'flex', flexDirection: 'column', width }}>
            {months ? (
                <div style={{ display: 'flex', position: 'relative', width, height: monthSize * 1.5 }}>
                    {labels.map((l) => (
                        <div
                            key={l.text}
                            style={{
                                position: 'absolute',
                                left: l.x,
                                top: 0,
                                fontFamily: 'Geist Mono',
                                fontSize: monthSize,
                                color: monthColor ?? palette.muted,
                            }}
                        >
                            {l.text}
                        </div>
                    ))}
                </div>
            ) : null}
            <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
                {days.map((d, i) => {
                    const idx = offset + i;
                    const x = Math.floor(idx / 7) * (cell + gap);
                    const y = (idx % 7) * (cell + gap);
                    const lvl = heatLevel(d.count, t);
                    const fill = d.future ? colors.future : lvl === 0 ? colors.empty : colors.levels[lvl - 1];
                    return <rect key={d.date} x={x} y={y} width={cell} height={cell} rx={r} fill={fill} />;
                })}
            </svg>
        </div>
    );
}

// Story cards split the year into two half-year rows so the cells read bigger
export function HeatmapYear({ days, split, ...rest }: HeatmapProps & { split?: boolean }) {
    if (!split) return <Heatmap days={days} {...rest} />;
    const scale = rest.scale ?? thresholds(days);
    const mid = days.findIndex((d) => d.date.slice(5, 7) === '07');
    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>
            <Heatmap days={days.slice(0, mid)} {...rest} scale={scale} />
            <Heatmap days={days.slice(mid)} {...rest} scale={scale} />
        </div>
    );
}

export function HeatLegend({ palette, size = 16, ramp }: { palette: Palette; size?: number; ramp?: [string, string, string, string] }) {
    const c = heatColors(palette, ramp);
    return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontFamily: 'Geist Mono', fontSize: size, color: palette.muted }}>
            <span style={{ marginRight: 4 }}>Less</span>
            {[c.empty, ...c.levels].map((f) => (
                <div key={f} style={{ width: size, height: size, borderRadius: size * 0.25, backgroundColor: f }} />
            ))}
            <span style={{ marginLeft: 4 }}>More</span>
        </div>
    );
}

// ---------- breakdown (segmented share bar with direct labels) ----------

export function BreakdownBar({
    items,
    palette,
    width,
    height = 18,
    labelSize = 22,
    font = 'Geist',
}: {
    items: BreakdownItem[];
    palette: Palette;
    width: number;
    height?: number;
    labelSize?: number;
    font?: string;
}) {
    const shown = items.filter((i) => i.share > 0);
    if (!shown.length) return null;
    const gap = 4;
    const usable = width - gap * (shown.length - 1);
    return (
        <div style={{ display: 'flex', flexDirection: 'column', width, gap: 16 }}>
            <div style={{ display: 'flex', width, height, gap }}>
                {shown.map((it, i) => (
                    <div
                        key={it.label}
                        style={{
                            width: Math.max(6, usable * it.share),
                            height,
                            backgroundColor: it.color,
                            borderTopLeftRadius: i === 0 ? height / 2 : 3,
                            borderBottomLeftRadius: i === 0 ? height / 2 : 3,
                            borderTopRightRadius: i === shown.length - 1 ? height / 2 : 3,
                            borderBottomRightRadius: i === shown.length - 1 ? height / 2 : 3,
                        }}
                    />
                ))}
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', columnGap: 28, rowGap: 10 }}>
                {shown.map((it) => (
                    <div key={it.label} style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: labelSize, fontFamily: font }}>
                        <div style={{ width: labelSize * 0.55, height: labelSize * 0.55, borderRadius: 3, backgroundColor: it.color }} />
                        <span style={{ color: palette.text }}>{safeText(it.label) || 'Other'}</span>
                        <span style={{ color: palette.muted, fontFamily: 'Geist Mono' }}>{pct(it.share)}</span>
                    </div>
                ))}
            </div>
        </div>
    );
}

// ---------- small pieces ----------

export function Avatar({ src, size, palette, name, ring = true }: { src: string | null; size: number; palette: Palette; name: string; ring?: boolean }) {
    const style: CSSProperties = {
        width: size,
        height: size,
        borderRadius: size,
        border: ring ? `${Math.max(2, size * 0.035)}px solid ${palette.line}` : 'none',
    };
    if (src) return <img src={src} width={size} height={size} style={{ ...style, objectFit: 'cover' }} alt="" />;
    return (
        <div
            style={{
                ...style,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: palette.accent,
                color: palette.onAccent,
                fontFamily: 'Geist',
                fontWeight: 700,
                fontSize: size * 0.42,
            }}
        >
            {name.slice(0, 1).toUpperCase()}
        </div>
    );
}

export function Chip({ children, palette, size = 22, solid = false }: { children: ReactNode; palette: Palette; size?: number; solid?: boolean }) {
    return (
        <div
            style={{
                display: 'flex',
                alignItems: 'center',
                height: size * 2,
                padding: `0 ${size * 0.8}px`,
                borderRadius: size * 2,
                border: solid ? 'none' : `2px solid ${palette.line}`,
                backgroundColor: solid ? palette.accent : 'transparent',
                color: solid ? palette.onAccent : palette.text,
                fontFamily: 'Geist',
                fontWeight: 500,
                fontSize: size,
            }}
        >
            {children}
        </div>
    );
}

export function Qr({ qr, size, palette }: { qr: QrData; size: number; palette: Palette }) {
    const pad = Math.round(size * 0.09);
    const inner = size - pad * 2;
    return (
        <div
            style={{
                display: 'flex',
                width: size,
                height: size,
                padding: pad,
                borderRadius: size * 0.12,
                backgroundColor: palette.mode === 'light' ? '#FFFFFF' : '#F4F4EF',
            }}
        >
            <svg width={inner} height={inner} viewBox={`0 0 ${qr.size} ${qr.size}`} shapeRendering="crispEdges">
                <path d={qr.path} fill="#0B0B0C" />
            </svg>
        </div>
    );
}

// The DevRecap mark, same geometry as components/brand/Logo
export function Mark({ size, palette }: { size: number; palette: Palette }) {
    const cells = [
        [1.5, 16.5, 0.26],
        [9, 16.5, 0.46],
        [16.5, 16.5, 0.7],
        [9, 9, 0.46],
        [16.5, 9, 0.7],
    ];
    const top = palette.id === 'cobalt' || palette.mode === 'light' ? palette.accent : '#D4FF3A';
    return (
        <svg width={size} height={size} viewBox="0 0 24 24">
            {cells.map(([x, y, o]) => (
                <rect key={`${x}-${y}`} x={x} y={y} width="6" height="6" rx="1.6" fill={palette.text} fillOpacity={o} />
            ))}
            <rect x="16.5" y="1.5" width="6" height="6" rx="1.6" fill={top} />
        </svg>
    );
}

export function Brand({ palette, size = 24 }: { palette: Palette; size?: number }) {
    return (
        <div style={{ display: 'flex', alignItems: 'center', gap: size * 0.45 }}>
            <Mark size={size * 1.25} palette={palette} />
            <span style={{ fontFamily: 'Geist', fontWeight: 600, fontSize: size, letterSpacing: -0.5, color: palette.text }}>devrecap.site</span>
        </div>
    );
}

// Footer shared by most templates: quote + brand on the left, QR on the right
export function Footer({ config, palette, qr, quoteFont, qrSize = 132 }: { config: CardConfig; palette: Palette; qr: QrData | null; quoteFont: string; qrSize?: number }) {
    const quote = safeText(config.quote);
    return (
        <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 32 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 22, flex: 1 }}>
                {quote ? (
                    <div style={{ display: 'flex', fontFamily: quoteFont, fontSize: 32, lineHeight: 1.3, color: palette.text, maxWidth: 680 }}>
                        {`“${quote}”`}
                    </div>
                ) : null}
                <Brand palette={palette} />
            </div>
            {config.show.qr && qr ? <Qr qr={qr} size={qrSize} palette={palette} /> : null}
        </div>
    );
}

// Tiled diagonal watermark baked into every preview. Covers the whole card.
export function Watermark({ w, h, palette }: { w: number; h: number; palette: Palette }) {
    const rows = Math.ceil((h * 1.9) / 158);
    const line = 'PREVIEW   devrecap.site   '.repeat(6);
    const ink = palette.mode === 'light' ? '#0B0B0C' : '#FFFFFF';
    return (
        <div style={{ position: 'absolute', left: 0, top: 0, width: w, height: h, display: 'flex', overflow: 'hidden' }}>
            <div
                style={{
                    position: 'absolute',
                    left: -w * 0.6,
                    top: -h * 0.45,
                    width: w * 2.2,
                    height: h * 1.9,
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    transform: 'rotate(-28deg)',
                }}
            >
                {Array.from({ length: rows }, (_, i) => (
                    <div
                        key={i}
                        style={{
                            display: 'flex',
                            whiteSpace: 'nowrap',
                            marginLeft: (i % 2) * -180,
                            fontFamily: 'Geist',
                            fontWeight: 800,
                            fontSize: 32,
                            letterSpacing: 6,
                            color: alpha(ink, 0.105),
                        }}
                    >
                        {line}
                    </div>
                ))}
            </div>
            <div
                style={{
                    position: 'absolute',
                    left: w / 2 - 170,
                    top: h / 2 - 44,
                    width: 340,
                    height: 88,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderRadius: 88,
                    backgroundColor: alpha(palette.mode === 'light' ? '#FFFFFF' : '#0B0B0C', 0.72),
                    border: `3px solid ${alpha(ink, 0.35)}`,
                    color: alpha(ink, 0.9),
                    fontFamily: 'Geist',
                    fontWeight: 800,
                    fontSize: 40,
                    letterSpacing: 10,
                }}
            >
                PREVIEW
            </div>
        </div>
    );
}

export function profileUrl(s: { platform: string; username: string }) {
    return s.platform === 'leetcode' ? `https://leetcode.com/u/${s.username}` : `https://github.com/${s.username}`;
}

export const platformLabel = (p: string) => (p === 'leetcode' ? 'LeetCode' : 'GitHub');
