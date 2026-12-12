import type { CSSProperties, ReactNode } from 'react';
import { fitSize } from '../fonts';
import {
    Avatar,
    Background,
    BreakdownBar,
    Brand,
    Chip,
    Heatmap,
    HeatmapYear,
    Qr,
    dayLabel,
    displayName,
    fmt,
    pickTiles,
    platformLabel,
    safeText,
    type TemplateProps,
} from '../parts';
import type { Palette } from '../catalog';

function Tile({ palette, children, style }: { palette: Palette; children: ReactNode; style?: CSSProperties }) {
    return (
        <div
            style={{
                display: 'flex',
                flexDirection: 'column',
                padding: 30,
                borderRadius: 28,
                backgroundColor: palette.tile,
                border: `2px solid ${palette.line}`,
                ...style,
            }}
        >
            {children}
        </div>
    );
}

const label = (palette: Palette, text: string, color?: string) => (
    <span style={{ fontFamily: 'Geist Mono', fontSize: 19, color: color ?? palette.muted }}>{text}</span>
);

// Bento: the year as a grid of tiles
export function Bento({ w, h, story, config, palette, font, stats, avatars, qr, bgImage }: TemplateProps) {
    const s = stats[0];
    const pad = 56;
    const gap = 16;
    const inner = w - pad * 2;
    const name = displayName(s);
    const total = fmt(s.total);
    const half = (inner - gap) / 2;
    const totalSize = fitSize(total, font.display, half - 60, story ? 150 : 128);
    const tiles = pickTiles(s, 6).slice(1, 4); // the streak has its own tile
    const quote = safeText(config.quote);
    const rowGrow: CSSProperties = story ? { flexGrow: 1 } : {};

    return (
        <div style={{ width: w, height: h, display: 'flex', position: 'relative', fontFamily: font.body, color: palette.text }}>
            <Background palette={palette} w={w} h={h} bgImage={bgImage} />
            <div style={{ position: 'absolute', left: pad, top: pad, width: inner, height: h - pad * 2, display: 'flex', flexDirection: 'column', gap }}>
                {/* identity + year */}
                <div style={{ display: 'flex', gap }}>
                    <Tile palette={palette} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 24 }}>
                        {config.show.avatar ? <Avatar src={avatars[0]} size={104} palette={palette} name={name} /> : null}
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0 }}>
                            <span style={{ fontFamily: font.display, fontSize: 42, fontWeight: 700, letterSpacing: -1, maxWidth: 520, overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }}>
                                {name}
                            </span>
                            <span style={{ fontFamily: 'Geist Mono', fontSize: 22, color: palette.muted }}>@{s.username}</span>
                            {s.persona ? (
                                <div style={{ display: 'flex', marginTop: 8 }}>
                                    <Chip palette={palette} size={18}>
                                        {s.persona}
                                    </Chip>
                                </div>
                            ) : null}
                        </div>
                    </Tile>
                    <Tile palette={palette} style={{ width: 250, backgroundColor: palette.accent, border: 'none', justifyContent: 'space-between' }}>
                        {label(palette, platformLabel(s.platform), palette.onAccent)}
                        <span style={{ fontFamily: font.display, fontSize: 84, fontWeight: 800, letterSpacing: -3, color: palette.onAccent, lineHeight: 1 }}>
                            {String(s.year)}
                        </span>
                    </Tile>
                </div>

                {/* total + streak: this row takes the spare height */}
                <div style={{ display: 'flex', gap, flexGrow: 1 }}>
                    <Tile palette={palette} style={{ width: half, justifyContent: 'space-between', minHeight: 230 }}>
                        {label(palette, `Total ${s.totalLabel}`)}
                        <span style={{ fontFamily: font.display, fontSize: totalSize, fontWeight: 800, letterSpacing: -totalSize * 0.04, lineHeight: 1 }}>{total}</span>
                    </Tile>
                    <Tile
                        palette={palette}
                        style={{
                            width: half,
                            justifyContent: 'space-between',
                            backgroundImage: `linear-gradient(135deg, ${palette.heat[3]} 0%, ${palette.heat[1]} 100%)`,
                            border: 'none',
                        }}
                    >
                        {label(palette, 'Longest streak', palette.onAccent)}
                        <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, color: palette.onAccent }}>
                            <span style={{ fontFamily: font.display, fontSize: story ? 150 : 128, fontWeight: 800, letterSpacing: -4, lineHeight: 1 }}>
                                {fmt(s.longestStreak)}
                            </span>
                            <span style={{ fontSize: 30, fontWeight: 600 }}>{s.longestStreak === 1 ? 'day' : 'days'}</span>
                        </div>
                    </Tile>
                </div>

                {config.show.heatmap ? (
                    <Tile palette={palette} style={{ gap: 14, ...rowGrow, justifyContent: 'center' }}>
                        {story ? (
                            <HeatmapYear days={s.days} palette={palette} width={inner - 64} gap={6} split monthSize={20} />
                        ) : (
                            <Heatmap days={s.days} palette={palette} width={inner - 64} gap={4} monthSize={17} />
                        )}
                    </Tile>
                ) : null}

                {config.show.stats ? (
                    <div style={{ display: 'flex', gap }}>
                        {tiles.map((t) => (
                            <Tile key={t.label} palette={palette} style={{ flex: 1, gap: 12 }}>
                                {label(palette, t.label)}
                                <span style={{ fontFamily: font.display, fontSize: 56, fontWeight: 700, letterSpacing: -1.5, lineHeight: 1 }}>{t.value}</span>
                            </Tile>
                        ))}
                        {s.busiestDay && tiles.length < 3 ? (
                            <Tile palette={palette} style={{ flex: 1, gap: 12 }}>
                                {label(palette, 'Busiest day')}
                                <span style={{ fontFamily: font.display, fontSize: 56, fontWeight: 700, letterSpacing: -1.5, lineHeight: 1 }}>{dayLabel(s.busiestDay.date)}</span>
                            </Tile>
                        ) : null}
                    </div>
                ) : null}

                <div style={{ display: 'flex', gap }}>
                    <Tile palette={palette} style={{ flex: 1, justifyContent: 'space-between', gap: 24 }}>
                        {config.show.breakdown && s.breakdown.length ? (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                                {label(palette, s.breakdownTitle)}
                                <BreakdownBar items={s.breakdown.slice(0, 4)} palette={palette} width={config.show.qr && qr ? inner - 64 - 196 - gap : inner - 64} labelSize={20} />
                            </div>
                        ) : quote ? null : config.show.badges && s.badges.length ? (
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                                {s.badges.slice(0, 4).map((b) => (
                                    <Chip key={b} palette={palette} size={19}>
                                        {b}
                                    </Chip>
                                ))}
                            </div>
                        ) : null}
                        {quote ? <span style={{ fontFamily: font.display, fontSize: 28, lineHeight: 1.3 }}>{`“${quote}”`}</span> : null}
                        <Brand palette={palette} size={22} />
                    </Tile>
                    {config.show.qr && qr ? (
                        <Tile palette={palette} style={{ width: 196, alignItems: 'center', justifyContent: 'center', padding: 24 }}>
                            <Qr qr={qr} size={148} palette={palette} />
                        </Tile>
                    ) : null}
                </div>
            </div>
        </div>
    );
}
