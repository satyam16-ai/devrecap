import { fitSize } from '../fonts';
import {
    Avatar,
    Background,
    Chip,
    Footer,
    HeatmapYear,
    displayName,
    fmt,
    pickTiles,
    platformLabel,
    type TemplateProps,
} from '../parts';

// Poster: type first. A giant numeral, the name, three facts, the heatmap as texture.
export function Poster({ w, h, story, config, palette, font, stats, avatars, qr, bgImage }: TemplateProps) {
    const s = stats[0];
    const pad = 72;
    const inner = w - pad * 2;
    const total = fmt(s.total);
    const condensed = font.display === 'Anton';
    const bigSize = fitSize(total, font.display, inner, story ? 420 : condensed ? 380 : 300);
    const name = displayName(s);
    const nameSize = fitSize(name, font.display, inner, condensed ? 104 : 78);
    const tiles = pickTiles(s, 3);
    const upper = condensed ? (t: string) => t.toUpperCase() : (t: string) => t;

    return (
        <div style={{ width: w, height: h, display: 'flex', position: 'relative', fontFamily: font.body, color: palette.text }}>
            <Background palette={palette} w={w} h={h} bgImage={bgImage} />
            <div style={{ position: 'absolute', left: pad, top: pad, width: inner, height: h - pad * 2, display: 'flex', flexDirection: 'column' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontFamily: 'Geist Mono', fontSize: 22, letterSpacing: 4, color: palette.muted }}>
                        {`${platformLabel(s.platform).toUpperCase()} YEAR IN REVIEW`}
                    </span>
                    <Chip palette={palette} solid size={22}>
                        {String(s.year)}
                    </Chip>
                </div>

                <div style={{ display: 'flex', flexGrow: 1, minHeight: 24 }} />

                <span
                    style={{
                        fontFamily: font.display,
                        fontSize: bigSize,
                        fontWeight: condensed ? 400 : 900,
                        lineHeight: 0.86,
                        letterSpacing: condensed ? -bigSize * 0.01 : -bigSize * 0.05,
                        color: palette.accent,
                    }}
                >
                    {total}
                </span>
                <span style={{ fontFamily: font.display, fontSize: condensed ? 64 : 52, fontWeight: condensed ? 400 : 700, marginTop: 20, letterSpacing: condensed ? 1 : -1, color: palette.text }}>
                    {upper(`${s.totalLabel} in one year`)}
                </span>

                <div style={{ display: 'flex', height: 3, backgroundColor: palette.line, margin: story ? '64px 0' : '40px 0' }} />

                <div style={{ display: 'flex', alignItems: 'center', gap: 28 }}>
                    {config.show.avatar ? <Avatar src={avatars[0]} size={story ? 132 : 108} palette={palette} name={name} /> : null}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, minWidth: 0 }}>
                        <span
                            style={{
                                fontFamily: font.display,
                                fontSize: Math.min(nameSize, config.show.avatar ? nameSize * 0.85 : nameSize),
                                fontWeight: condensed ? 400 : 800,
                                lineHeight: 1,
                                letterSpacing: condensed ? 0.5 : -2,
                                maxWidth: config.show.avatar ? inner - 140 : inner,
                                overflow: 'hidden',
                                whiteSpace: 'nowrap',
                                textOverflow: 'ellipsis',
                            }}
                        >
                            {upper(name)}
                        </span>
                        <span style={{ fontFamily: 'Geist Mono', fontSize: 24, color: palette.muted }}>@{s.username}</span>
                    </div>
                </div>

                {config.show.stats ? (
                    <div style={{ display: 'flex', marginTop: story ? 64 : 40 }}>
                        {tiles.map((t, i) => (
                            <div
                                key={t.label}
                                style={{
                                    display: 'flex',
                                    flexDirection: 'column',
                                    flex: 1,
                                    gap: 8,
                                    paddingLeft: i === 0 ? 0 : 28,
                                    borderLeft: i === 0 ? 'none' : `3px solid ${palette.line}`,
                                }}
                            >
                                <span style={{ fontFamily: font.display, fontSize: condensed ? 76 : 60, fontWeight: condensed ? 400 : 800, lineHeight: 1, letterSpacing: condensed ? 0 : -1.5 }}>
                                    {t.value}
                                    {t.unit ? <span style={{ fontSize: 26, marginLeft: 8, color: palette.muted, fontFamily: font.body, fontWeight: 500 }}>{t.unit}</span> : null}
                                </span>
                                <span style={{ fontFamily: 'Geist Mono', fontSize: 19, color: palette.muted }}>{t.label}</span>
                            </div>
                        ))}
                    </div>
                ) : null}

                {config.show.badges && s.badges.length ? (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginTop: story ? 48 : 32 }}>
                        {s.badges.slice(0, 4).map((b) => (
                            <Chip key={b} palette={palette} size={20}>
                                {b}
                            </Chip>
                        ))}
                    </div>
                ) : null}

                {config.show.heatmap ? (
                    <div style={{ display: 'flex', marginTop: story ? 64 : 40 }}>
                        <HeatmapYear days={s.days} palette={palette} width={inner} gap={story ? 6 : 4} split={story} months={false} />
                    </div>
                ) : null}

                <div style={{ display: 'flex', flexGrow: 1, minHeight: 32, maxHeight: story ? 200 : 48 }} />
                <Footer config={config} palette={palette} qr={qr} quoteFont={font.display} qrSize={story ? 150 : 120} />
            </div>
        </div>
    );
}
