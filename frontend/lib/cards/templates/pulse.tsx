import { fitSize } from '../fonts';
import {
    Avatar,
    Background,
    BreakdownBar,
    Chip,
    Footer,
    HeatLegend,
    HeatmapYear,
    displayName,
    fmt,
    pickTiles,
    platformLabel,
    safeText,
    type TemplateProps,
} from '../parts';

// Pulse: one huge number, the full-year heatmap, four tiles, language/difficulty split
export function Pulse({ w, h, story, config, palette, font, stats, avatars, qr, bgImage }: TemplateProps) {
    const s = stats[0];
    const pad = 72;
    const inner = w - pad * 2;
    const total = fmt(s.total);
    const bigSize = fitSize(total, font.display, inner, story ? 300 : 236);
    const tiles = pickTiles(s, 4);
    const name = displayName(s);
    const bio = safeText(s.bio);

    return (
        <div style={{ width: w, height: h, display: 'flex', position: 'relative', fontFamily: font.body, color: palette.text }}>
            <Background palette={palette} w={w} h={h} bgImage={bgImage} />
            <div style={{ position: 'absolute', left: pad, top: pad, width: inner, height: h - pad * 2, display: 'flex', flexDirection: 'column' }}>
                {/* header */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 24 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 24, minWidth: 0 }}>
                        {config.show.avatar ? <Avatar src={avatars[0]} size={92} palette={palette} name={name} /> : null}
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                            <span style={{ fontFamily: font.display, fontSize: 40, fontWeight: 700, letterSpacing: -1, maxWidth: 640, overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }}>
                                {name}
                            </span>
                            <span style={{ fontFamily: 'Geist Mono', fontSize: 24, color: palette.muted }}>
                                @{s.username} on {platformLabel(s.platform)}
                            </span>
                        </div>
                    </div>
                    <Chip palette={palette} solid size={24}>
                        {String(s.year)}
                    </Chip>
                </div>

                {/* the number */}
                <div style={{ display: 'flex', flexDirection: 'column', marginTop: story ? 120 : 56 }}>
                    <span style={{ fontFamily: font.display, fontSize: bigSize, fontWeight: 800, lineHeight: 0.92, letterSpacing: -bigSize * 0.045 }}>
                        {total}
                    </span>
                    <span style={{ marginTop: 18, fontSize: 34, color: palette.muted }}>
                        {s.totalLabel} in {s.year}
                        {s.persona ? `, ${s.persona.toLowerCase().startsWith('the ') ? s.persona : `a ${s.persona}`} year` : ''}
                    </span>
                </div>

                {bio && story ? (
                    <div style={{ display: 'flex', marginTop: 28, fontSize: 28, lineHeight: 1.4, color: palette.muted, maxWidth: inner }}>
                        {bio.slice(0, 140)}
                    </div>
                ) : null}

                <div style={{ display: 'flex', flexGrow: 1, minHeight: 32 }} />

                {config.show.heatmap ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                        <HeatmapYear days={s.days} palette={palette} width={inner} gap={story ? 6 : 4} split={story} monthSize={story ? 22 : 18} />
                        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                            <HeatLegend palette={palette} size={story ? 18 : 15} />
                        </div>
                    </div>
                ) : null}

                {config.show.stats ? (
                    <div style={{ display: 'flex', gap: 16, marginTop: story ? 56 : 32 }}>
                        {tiles.map((t) => (
                            <div
                                key={t.label}
                                style={{
                                    display: 'flex',
                                    flexDirection: 'column',
                                    flex: 1,
                                    padding: story ? '30px 28px' : '24px 24px',
                                    borderRadius: 20,
                                    backgroundColor: palette.tile,
                                    border: `2px solid ${palette.line}`,
                                }}
                            >
                                <span style={{ fontFamily: 'Geist Mono', fontSize: 19, color: palette.muted }}>{t.label}</span>
                                <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginTop: 10 }}>
                                    <span style={{ fontFamily: font.display, fontSize: story ? 64 : 54, fontWeight: 700, letterSpacing: -1.5, lineHeight: 1 }}>{t.value}</span>
                                    {t.unit ? <span style={{ fontSize: 22, color: palette.muted }}>{t.unit}</span> : null}
                                </div>
                            </div>
                        ))}
                    </div>
                ) : null}

                {config.show.breakdown && s.breakdown.length ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 16, marginTop: story ? 56 : 32 }}>
                        <span style={{ fontFamily: 'Geist Mono', fontSize: 19, color: palette.muted }}>{s.breakdownTitle}</span>
                        <BreakdownBar items={s.breakdown} palette={palette} width={inner} labelSize={22} />
                    </div>
                ) : null}

                {config.show.badges && s.badges.length ? (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginTop: story ? 48 : 28 }}>
                        {s.badges.slice(0, story ? 5 : 4).map((b) => (
                            <Chip key={b} palette={palette} size={20}>
                                {b}
                            </Chip>
                        ))}
                    </div>
                ) : null}

                <div style={{ display: 'flex', flexGrow: 1, minHeight: 32, maxHeight: story ? 400 : 56 }} />
                <Footer config={config} palette={palette} qr={qr} quoteFont={font.display} qrSize={story ? 150 : 124} />
            </div>
        </div>
    );
}
