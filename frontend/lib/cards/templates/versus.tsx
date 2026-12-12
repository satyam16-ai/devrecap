/* eslint-disable @next/next/no-img-element -- Satori renders plain <img>, not next/image */
import type { RecapStats } from '@/lib/stats/types';
import { fitText } from '../fonts';
import { iconUrl, type IconName } from '../icons';
import { alpha } from '../color';
import { Background, HeatmapYear, Qr, consistencyScore, displayName, fmt, platformLabel, rankFor, type TemplateProps } from '../parts';
import { battleRounds, battleScore } from '../rounds';

export { battleRounds, battleScore };

// Versus: the original DevRecap battle card. Two players, a crown for the
// winner, a red VS badge and one row per round with the better number lit up.

const VS_RED = '#DC2626';
const GOLD = '#FACC15';

const ROUND_ICONS: Record<string, IconName> = {
    Contributions: 'calendar-blank',
    Submissions: 'calendar-blank',
    'Active days': 'fire',
    'Longest streak': 'trend-up',
    'Best day': 'lightning',
    'Pull requests': 'git-pull-request',
    'Stars earned': 'star',
    'Problems solved': 'trophy',
    'Hard solved': 'crown',
};

function Icon({ name, color, size }: { name: IconName; color: string; size: number }) {
    return <img src={iconUrl(name, color)} width={size} height={size} style={{ width: size, height: size }} alt="" />;
}

export function Versus({ w, h, story, config, palette, font, stats, avatars, qr, bgImage }: TemplateProps) {
    const [A, B] = stats;
    const light = palette.mode === 'light';
    const pad = story ? 76 : 60;
    const inner = w - pad * 2;
    const rounds = battleRounds(A, B);
    const [sa, sb] = battleScore(rounds);
    const winner = sa === sb ? null : sa > sb ? 0 : 1;

    const glass = light ? alpha(palette.text, 0.05) : 'rgba(255,255,255,0.05)';
    const glassLine = light ? alpha(palette.text, 0.1) : 'rgba(255,255,255,0.07)';
    const muted = alpha(palette.text, light ? 0.62 : 0.55);
    const better = light ? '#15803D' : '#4ADE80';
    const loser = light ? '#94A3B8' : '#334155';

    const avatarSize = story ? 230 : 188;
    const crownH = story ? 64 : 54;
    const vsSize = story ? 164 : 140;
    const colW = Math.round(inner * 0.36);
    const showHeat = story && config.show.heatmap;
    const rowH = story ? (showHeat ? 90 : 128) : 92;
    const rowGap = story ? (showHeat ? 12 : 16) : 12;

    const player = (s: RecapStats, avatar: string | null, won: boolean) => {
        const name = displayName(s);
        const ring = won ? GOLD : loser;
        return (
            <div style={{ display: 'flex', flexShrink: 0, flexDirection: 'column', alignItems: 'center', width: colW }}>
                <div style={{ display: 'flex', flexShrink: 0, height: crownH, alignItems: 'flex-end' }}>
                    {won ? <Icon name="crown" color={GOLD} size={story ? 72 : 60} /> : null}
                </div>
                <div style={{ display: 'flex', flexShrink: 0, position: 'relative', marginTop: 4 }}>
                    {config.show.avatar ? (
                        <div
                            style={{
                                display: 'flex',
                                flexShrink: 0,
                                borderRadius: 999,
                                border: `8px solid ${ring}`,
                                ...(won ? { boxShadow: '0 10px 44px rgba(234,179,8,0.45)' } : {}),
                            }}
                        >
                            {avatar ? (
                                <img
                                    src={avatar}
                                    width={avatarSize}
                                    height={avatarSize}
                                    style={{ width: avatarSize, height: avatarSize, borderRadius: avatarSize, objectFit: 'cover' }}
                                    alt=""
                                />
                            ) : (
                                <div
                                    style={{
                                        display: 'flex',
                                        width: avatarSize,
                                        height: avatarSize,
                                        borderRadius: avatarSize,
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        backgroundColor: palette.accent,
                                        color: palette.onAccent,
                                        fontFamily: 'Geist',
                                        fontWeight: 800,
                                        fontSize: avatarSize * 0.42,
                                    }}
                                >
                                    {name.slice(0, 1).toUpperCase()}
                                </div>
                            )}
                        </div>
                    ) : (
                        <div style={{ display: 'flex', height: 20 }} />
                    )}
                    {won && config.show.avatar ? (
                        <div style={{ position: 'absolute', left: 0, right: 0, bottom: -18, display: 'flex', justifyContent: 'center' }}>
                            <div
                                style={{
                                    display: 'flex',
                                    padding: story ? '8px 22px' : '6px 18px',
                                    borderRadius: 40,
                                    backgroundColor: GOLD,
                                    color: '#111111',
                                    fontFamily: 'Geist',
                                    fontSize: story ? 21 : 18,
                                    fontWeight: 800,
                                    letterSpacing: 2,
                                }}
                            >
                                WINNER
                            </div>
                        </div>
                    ) : null}
                </div>
                <span
                    style={{
                        marginTop: story ? 40 : 34,
                        fontFamily: font.display,
                        fontSize: fitText(name, font.display, colW, story ? 50 : 42, 24),
                        fontWeight: 800,
                        letterSpacing: -1,
                        lineHeight: 1.1,
                        color: palette.text,
                        maxWidth: colW,
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                    }}
                >
                    {name}
                </span>
                <span style={{ marginTop: 6, fontFamily: font.body, fontSize: story ? 26 : 22, fontWeight: 600, color: palette.accent }}>
                    @{s.username}
                </span>
                <span
                    style={{
                        marginTop: 8,
                        fontFamily: 'Geist',
                        fontSize: story ? 19 : 16,
                        fontWeight: 800,
                        letterSpacing: 2.5,
                        textTransform: 'uppercase',
                        color: muted,
                    }}
                >
                    {`${rankFor(consistencyScore(s))} rank`}
                </span>
            </div>
        );
    };

    return (
        <div style={{ width: w, height: h, display: 'flex', flexShrink: 0, position: 'relative', fontFamily: font.body, color: palette.text }}>
            <Background palette={palette} w={w} h={h} bgImage={bgImage} photo={config.intensity} />
            {/* centre seam */}
            <div
                style={{
                    position: 'absolute',
                    left: w / 2 - 1,
                    top: 0,
                    width: 2,
                    height: h,
                    backgroundImage: `linear-gradient(180deg, ${alpha(palette.text, 0)} 0%, ${alpha(palette.text, 0.12)} 50%, ${alpha(palette.text, 0)} 100%)`,
                }}
            />

            <div
                style={{
                    position: 'absolute',
                    left: pad,
                    top: pad,
                    width: inner,
                    height: h - pad * 2,
                    display: 'flex',
                    flexShrink: 0,
                    flexDirection: 'column',
                    alignItems: 'center',
                }}
            >
                {/* header */}
                <div
                    style={{
                        display: 'flex',
                        flexShrink: 0,
                        alignItems: 'center',
                        gap: 12,
                        padding: story ? '14px 34px' : '11px 28px',
                        borderRadius: 50,
                        backgroundColor: light ? alpha(palette.text, 0.06) : 'rgba(0,0,0,0.3)',
                        border: `2px solid ${light ? alpha(palette.text, 0.12) : 'rgba(255,255,255,0.1)'}`,
                    }}
                >
                    <Icon name="sword" color="#EF4444" size={story ? 30 : 26} />
                    <span style={{ fontFamily: 'Geist', fontSize: story ? 24 : 21, fontWeight: 800, letterSpacing: 4, color: palette.text }}>
                        {`${platformLabel(A.platform).toUpperCase()} BATTLE ${A.year}`}
                    </span>
                </div>

                {/* players and VS */}
                <div style={{ display: 'flex', flexShrink: 0, width: inner, justifyContent: 'space-between', marginTop: story ? 40 : 18, position: 'relative' }}>
                    {player(A, avatars[0], winner === 0)}
                    {player(B, avatars[1], winner === 1)}
                    <div
                        style={{
                            position: 'absolute',
                            left: inner / 2 - vsSize / 2,
                            top: crownH + (config.show.avatar ? avatarSize / 2 - vsSize / 2 + 12 : 0),
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            width: vsSize,
                        }}
                    >
                        <div
                            style={{
                                display: 'flex',
                                width: vsSize,
                                height: vsSize,
                                borderRadius: 200,
                                alignItems: 'center',
                                justifyContent: 'center',
                                backgroundColor: VS_RED,
                                border: `8px solid ${palette.bg[1]}`,
                                boxShadow: '0 16px 40px rgba(220,38,38,0.35)',
                                fontFamily: 'Geist',
                                fontStyle: 'italic',
                                fontWeight: 800,
                                fontSize: story ? 64 : 54,
                                letterSpacing: -2,
                                color: '#FFFFFF',
                            }}
                        >
                            VS
                        </div>
                        <span style={{ marginTop: 14, fontFamily: font.display, fontSize: story ? 44 : 38, fontWeight: 800, letterSpacing: 1, color: palette.text }}>
                            {`${sa} - ${sb}`}
                        </span>
                        <span style={{ fontFamily: 'Geist', fontSize: story ? 16 : 14, fontWeight: 700, letterSpacing: 2.5, color: muted }}>ROUNDS</span>
                    </div>
                </div>

                <div style={{ display: 'flex', flexGrow: 1, minHeight: story ? 40 : 20 }} />

                {/* rounds */}
                {config.show.stats ? (
                    <div style={{ display: 'flex', flexShrink: 0, flexDirection: 'column', width: inner, gap: rowGap }}>
                        {rounds.map((r) => {
                            const f = r.format ?? fmt;
                            const value = (v: number, lit: boolean) => (
                                <span
                                    style={{
                                        display: 'flex',
                                        justifyContent: 'center',
                                        width: 250,
                                        fontFamily: font.display,
                                        fontSize: story ? 46 : 38,
                                        fontWeight: lit ? 800 : 600,
                                        letterSpacing: -0.5,
                                        color: lit ? better : muted,
                                    }}
                                >
                                    {f(v)}
                                </span>
                            );
                            return (
                                <div
                                    key={r.label}
                                    style={{
                                        display: 'flex',
                                        flexShrink: 0,
                                        alignItems: 'center',
                                        justifyContent: 'space-between',
                                        height: rowH,
                                        padding: '0 24px',
                                        borderRadius: 24,
                                        backgroundColor: glass,
                                        border: `2px solid ${glassLine}`,
                                    }}
                                >
                                    {value(r.a, r.a > r.b)}
                                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
                                        <Icon name={ROUND_ICONS[r.label] ?? 'trophy'} color={muted} size={story ? 30 : 26} />
                                        <span
                                            style={{
                                                fontFamily: 'Geist',
                                                fontSize: story ? 18 : 15,
                                                fontWeight: 800,
                                                letterSpacing: 2.5,
                                                textTransform: 'uppercase',
                                                color: muted,
                                            }}
                                        >
                                            {r.label}
                                        </span>
                                    </div>
                                    {value(r.b, r.b > r.a)}
                                </div>
                            );
                        })}
                    </div>
                ) : null}

                {/* activity, story only: there is room for it there */}
                {showHeat ? (
                    <div style={{ display: 'flex', flexShrink: 0, flexDirection: 'column', width: inner, gap: 16, marginTop: 36 }}>
                        {[A, B].map((s) => (
                            <div key={s.username} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                                <span style={{ fontFamily: 'Geist', fontSize: 17, fontWeight: 700, letterSpacing: 2, color: muted }}>{`@${s.username}`}</span>
                                <HeatmapYear days={s.days} palette={palette} width={inner} gap={4} months={false} />
                            </div>
                        ))}
                    </div>
                ) : null}

                <div style={{ display: 'flex', flexGrow: 1, minHeight: story ? 36 : 18 }} />

                {/* footer */}
                <div
                    style={{
                        display: 'flex',
                        flexShrink: 0,
                        width: inner,
                        justifyContent: 'space-between',
                        alignItems: 'flex-end',
                        paddingTop: story ? 26 : 18,
                        borderTop: `2px solid ${glassLine}`,
                    }}
                >
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 4, fontFamily: 'Geist' }}>
                        <span style={{ fontSize: story ? 18 : 15, fontWeight: 700, letterSpacing: 2, color: muted }}>GENERATED ON DEVRECAP</span>
                        <span style={{ fontSize: story ? 30 : 26, fontWeight: 800, letterSpacing: 4, color: palette.text }}>DEVRECAP.SITE</span>
                    </div>
                    {config.show.qr && qr ? <Qr qr={qr} size={story ? 130 : 100} palette={palette} /> : null}
                </div>
            </div>
        </div>
    );
}
