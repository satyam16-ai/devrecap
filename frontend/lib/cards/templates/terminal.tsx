import {
    Avatar,
    Background,
    Brand,
    HeatmapYear,
    Qr,
    displayName,
    fmt,
    monthName,
    pct,
    pickTiles,
    safeText,
    type TemplateProps,
} from '../parts';
import { alpha } from '../color';

// Terminal: the year as a CLI session
export function Terminal({ w, h, story, config, palette, font, stats, avatars, qr, bgImage }: TemplateProps) {
    const s = stats[0];
    const pad = 56;
    const inner = w - pad * 2;
    const body = inner - 96;
    const mono = font.id === 'pixel' ? 'Press Start 2P' : font.display === 'Geist' ? 'Geist Mono' : font.display;
    const size = font.id === 'pixel' ? 19 : 28;
    const name = displayName(s);
    const quote = safeText(config.quote);
    const tiles = pickTiles(s, 6);

    const prompt = (cmd: string) => (
        <div style={{ display: 'flex', gap: 14, fontSize: size }}>
            <span style={{ color: palette.accent }}>$</span>
            <span style={{ color: palette.text }}>{cmd}</span>
        </div>
    );

    const dotted = (k: string, v: string) => {
        const dots = Math.max(3, 30 - k.length - v.length);
        return (
            <div key={k} style={{ display: 'flex', fontSize: size, whiteSpace: 'nowrap' }}>
                <span style={{ color: palette.muted }}>{k}</span>
                <span style={{ color: alpha(palette.muted, 0.45), margin: '0 10px' }}>{'.'.repeat(dots)}</span>
                <span style={{ color: palette.text }}>{v}</span>
            </div>
        );
    };

    const space = story ? 44 : 28;

    return (
        <div style={{ width: w, height: h, display: 'flex', position: 'relative', fontFamily: mono, color: palette.text }}>
            <Background palette={palette} w={w} h={h} bgImage={bgImage} />
            <div
                style={{
                    position: 'absolute',
                    left: pad,
                    top: pad,
                    width: inner,
                    height: h - pad * 2,
                    display: 'flex',
                    flexDirection: 'column',
                    borderRadius: 28,
                    border: `2px solid ${palette.line}`,
                    backgroundColor: palette.mode === 'light' ? alpha('#FFFFFF', 0.55) : alpha('#000000', 0.32),
                    overflow: 'hidden',
                }}
            >
                {/* window bar */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, height: 72, padding: '0 28px', borderBottom: `2px solid ${palette.line}` }}>
                    {[0.55, 0.35, 0.2].map((o) => (
                        <div key={o} style={{ width: 18, height: 18, borderRadius: 18, backgroundColor: alpha(palette.text, o) }} />
                    ))}
                    <span style={{ marginLeft: 18, fontFamily: 'Geist Mono', fontSize: 20, color: palette.muted }}>
                        {s.username}@devrecap: ~/{s.year}
                    </span>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', padding: 48, flexGrow: 1, gap: space }}>
                    {prompt(`devrecap --user ${s.username} --year ${s.year}`)}

                    <div style={{ display: 'flex', alignItems: 'center', gap: 28 }}>
                        {config.show.avatar ? <Avatar src={avatars[0]} size={112} palette={palette} name={name} /> : null}
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                            <span style={{ fontSize: font.id === 'pixel' ? 34 : 52, fontWeight: 700, color: palette.accent, letterSpacing: -1, lineHeight: 1 }}>
                                {fmt(s.total)}
                            </span>
                            <span style={{ fontSize: size, color: palette.muted }}>
                                {s.totalLabel}, {name.length > 22 ? s.username : name}
                            </span>
                        </div>
                    </div>

                    {config.show.stats ? (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: story ? 16 : 10 }}>
                            {dotted('longest streak', `${fmt(s.longestStreak)}d`)}
                            {dotted('current streak', `${fmt(s.currentStreak)}d`)}
                            {dotted('best month', monthName(s.busiestMonth?.month))}
                            {tiles.slice(3, story ? 6 : 5).map((t) => dotted(t.label.toLowerCase(), t.value))}
                        </div>
                    ) : null}

                    {config.show.breakdown && s.breakdown.length ? (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: story ? 14 : 10 }}>
                            {s.breakdown.slice(0, story ? 5 : 3).map((b) => (
                                <div key={b.label} style={{ display: 'flex', alignItems: 'center', gap: 18, fontSize: size }}>
                                    <span style={{ width: 230, color: palette.muted, overflow: 'hidden', whiteSpace: 'nowrap' }}>{safeText(b.label).toLowerCase()}</span>
                                    <div style={{ display: 'flex', width: body - 230 - 120, height: size * 0.7 }}>
                                        <div style={{ width: Math.max(8, (body - 350) * b.share), height: size * 0.7, borderRadius: 4, backgroundColor: b.color }} />
                                    </div>
                                    <span style={{ color: palette.text }}>{pct(b.share)}</span>
                                </div>
                            ))}
                        </div>
                    ) : null}

                    {config.show.heatmap ? (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                            {prompt('heatmap')}
                            <HeatmapYear days={s.days} palette={palette} width={body} gap={story ? 6 : 4} split={story} months={story} monthSize={20} />
                        </div>
                    ) : null}

                    {config.show.badges && s.badges.length ? (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, fontSize: size * 0.85 }}>
                            {s.badges.slice(0, 4).map((b) => (
                                <span key={b} style={{ color: palette.accent }}>
                                    [{b.toLowerCase().replace(/\s+/g, '-')}]
                                </span>
                            ))}
                        </div>
                    ) : null}

                    {quote ? (
                        <div style={{ display: 'flex', fontSize: size, color: palette.muted }}>
                            {`# ${quote}`}
                        </div>
                    ) : null}

                    <div style={{ display: 'flex', flexGrow: 1 }} />

                    <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between' }}>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                            <div style={{ display: 'flex', gap: 14, fontSize: size }}>
                                <span style={{ color: palette.accent }}>$</span>
                                <div style={{ width: size * 0.6, height: size * 1.1, backgroundColor: palette.accent }} />
                            </div>
                            <Brand palette={palette} size={22} />
                        </div>
                        {config.show.qr && qr ? <Qr qr={qr} size={story ? 150 : 124} palette={palette} /> : null}
                    </div>
                </div>
            </div>
        </div>
    );
}
