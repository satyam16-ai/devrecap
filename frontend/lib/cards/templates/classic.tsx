/* eslint-disable @next/next/no-img-element -- Satori renders plain <img>, not next/image */
import type { CSSProperties, ReactNode } from 'react';
import { fitText } from '../fonts';
import { iconUrl, type IconName } from '../icons';
import { activityChartUrl } from '../charts';
import { alpha } from '../color';
import {
    Background,
    HeatmapYear,
    Qr,
    consistencyScore,
    displayName,
    fmt,
    platformLabel,
    rankFor,
    safeText,
    shortMonth,
    smartBio,
    type TemplateProps,
} from '../parts';

// Classic: the original DevRecap card. Centred profile, persona and rank,
// activity, stat tiles, unlocked badges. "Elite" adds the gold treatment.

const GOLD_TEXT = 'linear-gradient(90deg, #FEF3C7 0%, #FACC15 50%, #FEF3C7 100%)';
const GOLD_RING = 'linear-gradient(45deg, #FACC15 0%, #F97316 100%)';
const GOLD_PILL = 'linear-gradient(90deg, #CA8A04 0%, #EA580C 100%)';

// Satori rejects style keys set to undefined, so pick one background property
const fill = (gradient: boolean, image: string, color: string): CSSProperties => (gradient ? { backgroundImage: image } : { backgroundColor: color });

function Icon({ name, color, size }: { name: IconName; color: string; size: number }) {
    return <img src={iconUrl(name, color)} width={size} height={size} style={{ width: size, height: size }} alt="" />;
}

export function Classic({ w, h, story, config, palette, font, stats, avatars, qr, bgImage }: TemplateProps) {
    const s = stats[0];
    const elite = !!config.elite;
    const show = { ...config.show, bio: config.show.bio ?? true }; // purchases saved before "bio" existed
    const activity = config.activity ?? 'heatmap';
    const light = palette.mode === 'light';

    const pad = story ? 84 : 60;
    const inner = w - pad * 2;
    const name = displayName(s);
    const consistency = consistencyScore(s);
    const rank = rankFor(consistency);
    const bio = show.bio ? smartBio(s, consistency) : '';
    const quote = safeText(config.quote);
    const badges = show.badges ? s.badges.slice(0, story ? 6 : 4) : [];
    // On the 4:5 card, shrink the profile block when there is a lot to fit
    const busy = !story && (!!quote ? 1 : 0) + (bio ? 1 : 0) + (badges.length ? 1 : 0) + (show.heatmap ? 1 : 0) + (show.stats ? 1 : 0) >= 5;

    const glass = light ? alpha(palette.text, 0.06) : 'rgba(255,255,255,0.08)';
    const glassLine = light ? alpha(palette.text, 0.1) : 'rgba(255,255,255,0.09)';
    const labelColor = alpha(palette.text, 0.62);
    const S = story ? 1.12 : busy ? 0.9 : 1; // profile scale

    const label = (text: string, icon?: IconName): ReactNode => (
        <div style={{ display: 'flex', flexShrink: 0, alignItems: 'center', gap: 8, fontSize: story ? 20 : 17, fontWeight: 700, letterSpacing: 2, textTransform: 'uppercase', color: labelColor, fontFamily: 'Geist' }}>
            {icon ? <Icon name={icon} color={labelColor} size={story ? 22 : 18} /> : null}
            {text}
        </div>
    );

    const goldText = (style: CSSProperties): CSSProperties =>
        elite ? { ...style, backgroundImage: GOLD_TEXT, backgroundClip: 'text', color: 'transparent' } : { ...style, color: palette.text };

    const avatarSize = Math.round(150 * S);
    const nameSize = fitText(name, font.display, inner - 40, Math.round(64 * S), 30);

    const totalLabel = palette.labels?.total ?? (s.platform === 'leetcode' ? 'Submissions' : 'Contributions');
    const streakLabel = palette.labels?.streak ?? 'Best streak';
    const extra = s.highlights.find((x) => x.value > 0);
    const tiles: { label: string; value: string; icon: IconName }[] = [
        { label: totalLabel, value: fmt(s.total), icon: 'calendar-blank' },
        { label: 'Active days', value: fmt(s.activeDays), icon: 'calendar-blank' },
        { label: streakLabel, value: `${fmt(s.longestStreak)} ${s.longestStreak === 1 ? 'day' : 'days'}`, icon: 'trend-up' },
        extra
            ? { label: extra.label, value: extra.format === 'rank' ? `#${fmt(extra.value)}` : fmt(extra.value), icon: 'lightning' }
            : { label: 'Best month', value: s.busiestMonth ? shortMonth(s.busiestMonth.month) : '-', icon: 'lightning' },
    ];

    const chartH = story ? 230 : 128;

    return (
        <div style={{ width: w, height: h, display: 'flex', flexShrink: 0, position: 'relative', fontFamily: font.body, color: palette.text }}>
            <Background palette={palette} w={w} h={h} bgImage={bgImage} photo={config.intensity} />
            {elite ? (
                <div
                    style={{
                        position: 'absolute',
                        right: -w * 0.18,
                        top: -w * 0.18,
                        width: w * 0.62,
                        height: w * 0.62,
                        borderRadius: w,
                        backgroundImage: 'radial-gradient(circle, rgba(250,204,21,0.22) 0%, rgba(249,115,22,0.08) 40%, rgba(249,115,22,0) 70%)',
                    }}
                />
            ) : null}

            {/* platform mark, top right */}
            <div style={{ position: 'absolute', right: pad, top: pad - 6, display: 'flex', flexShrink: 0, opacity: 0.55 }}>
                <Icon name={s.platform === 'leetcode' ? 'code' : 'github-logo'} color={s.platform === 'leetcode' ? '#FB923C' : palette.text} size={story ? 58 : 50} />
            </div>

            <div style={{ position: 'absolute', left: pad, top: pad, width: inner, height: h - pad * 2, display: 'flex', flexShrink: 0, flexDirection: 'column', alignItems: 'center' }}>
                {/* header */}
                <div
                    style={{
                        display: 'flex', flexShrink: 0,
                        padding: story ? '12px 28px' : '9px 22px',
                        borderRadius: 40,
                        backgroundColor: glass,
                        border: `2px solid ${glassLine}`,
                        fontFamily: 'Geist',
                        fontSize: story ? 22 : 19,
                        fontWeight: 700,
                        letterSpacing: 3,
                        textTransform: 'uppercase',
                        color: alpha(palette.text, 0.75),
                    }}
                >
                    {`${platformLabel(s.platform)} Recap ${s.year}`}
                </div>

                <div
                    style={{
                        display: 'flex', flexShrink: 0,
                        alignItems: 'center',
                        gap: 10,
                        marginTop: Math.round(14 * S),
                        padding: story ? '12px 28px' : '9px 22px',
                        borderRadius: 22,
                        backgroundImage: `linear-gradient(90deg, ${alpha(palette.accent, 0.24)} 0%, ${alpha(palette.vs[0], 0.12)} 100%)`,
                        border: `2px solid ${glassLine}`,
                    }}
                >
                    <Icon name="trophy" color="#FACC15" size={story ? 28 : 24} />
                    <span style={{ fontFamily: 'Geist', fontSize: story ? 27 : 23, fontWeight: 700, color: palette.text }}>{s.persona}</span>
                </div>

                {/* identity */}
                {show.avatar ? (
                    <div
                        style={{
                            display: 'flex', flexShrink: 0,
                            marginTop: Math.round(22 * S),
                            padding: Math.round(9 * S),
                            borderRadius: 999,
                            ...fill(elite, GOLD_RING, glass),
                            ...(elite ? { boxShadow: '0 10px 40px rgba(249,115,22,0.35)' } : {}),
                        }}
                    >
                        {avatars[0] ? (
                            <img
                                src={avatars[0]}
                                width={avatarSize}
                                height={avatarSize}
                                style={{ width: avatarSize, height: avatarSize, borderRadius: avatarSize, border: `${Math.round(7 * S)}px solid ${palette.bg[0]}`, objectFit: 'cover' }}
                                alt=""
                            />
                        ) : (
                            <div
                                style={{
                                    width: avatarSize,
                                    height: avatarSize,
                                    borderRadius: avatarSize,
                                    border: `${Math.round(7 * S)}px solid ${palette.bg[0]}`,
                                    display: 'flex', flexShrink: 0,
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
                ) : null}

                <div style={goldText({ display: 'flex', flexShrink: 0, marginTop: Math.round(16 * S), fontFamily: font.display, fontSize: nameSize, fontWeight: 800, letterSpacing: -1, lineHeight: 1.1 })}>{name}</div>

                <div style={{ display: 'flex', flexShrink: 0, alignItems: 'center', gap: 10, marginTop: 6 }}>
                    <span style={{ fontFamily: font.body, fontSize: Math.round(28 * S), fontWeight: 600, color: palette.accent }}>@{s.username}</span>
                    {elite ? <Icon name="seal-check" color="#38BDF8" size={Math.round(32 * S)} /> : null}
                </div>

                {elite ? (
                    <div style={goldText({ display: 'flex', flexShrink: 0, marginTop: 6, fontFamily: 'Geist', fontSize: Math.round(19 * S), fontWeight: 800, letterSpacing: 6 })}>ELITE DEVELOPER</div>
                ) : null}

                {bio ? (
                    <div
                        style={{
                            display: 'flex', flexShrink: 0,
                            marginTop: Math.round(18 * S),
                            padding: story ? '18px 32px' : '13px 26px',
                            borderRadius: 22,
                            backgroundColor: light ? alpha(palette.text, 0.05) : 'rgba(0,0,0,0.24)',
                            border: `2px solid ${glassLine}`,
                            maxWidth: inner - 80,
                            fontSize: Math.round(23 * S),
                            fontWeight: 500,
                            lineHeight: 1.4,
                            textAlign: 'center',
                            color: alpha(palette.text, 0.86),
                        }}
                    >
                        {`“${bio}”`}
                    </div>
                ) : null}

                {quote ? (
                    <div style={{ display: 'flex', flexShrink: 0, marginTop: Math.round(14 * S), maxWidth: inner - 80, fontFamily: 'Playfair Display', fontSize: Math.round(28 * S), lineHeight: 1.3, textAlign: 'center', color: palette.text }}>
                        {`“${quote}”`}
                    </div>
                ) : null}

                <div style={{ display: 'flex', flexGrow: 1, minHeight: story ? 40 : 18 }} />

                {/* rank and consistency */}
                {show.stats ? (
                    <div style={{ display: 'flex', flexShrink: 0, width: inner, justifyContent: 'space-between', alignItems: 'flex-end' }}>
                        <div style={{ display: 'flex', flexShrink: 0, flexDirection: 'column', gap: 10 }}>
                            {label('Rank')}
                            <div
                                style={{
                                    display: 'flex', flexShrink: 0,
                                    alignItems: 'center',
                                    gap: 8,
                                    padding: story ? '10px 20px' : '8px 16px',
                                    borderRadius: 14,
                                    ...fill(elite, GOLD_PILL, glass),
                                    fontFamily: 'Geist',
                                    fontSize: story ? 24 : 21,
                                    fontWeight: 800,
                                    letterSpacing: 2,
                                    color: elite ? '#FFFFFF' : palette.text,
                                }}
                            >
                                <Icon name="trophy" color={elite ? '#FFFFFF' : palette.text} size={story ? 24 : 20} />
                                {rank.toUpperCase()}
                            </div>
                        </div>
                        <div style={{ display: 'flex', flexShrink: 0, flexDirection: 'column', alignItems: 'flex-end', gap: 4 }}>
                            {label('Consistency')}
                            <span style={{ fontFamily: font.display, fontSize: story ? 92 : 70, fontWeight: 800, lineHeight: 1, letterSpacing: -2, color: palette.accent }}>{consistency}%</span>
                        </div>
                    </div>
                ) : null}

                {/* activity */}
                {show.heatmap ? (
                    <div style={{ display: 'flex', flexShrink: 0, flexDirection: 'column', width: inner, gap: 12, marginTop: story ? 44 : 24 }}>
                        <div style={{ display: 'flex', flexShrink: 0, justifyContent: 'space-between' }}>
                            {label('Activity', 'fire')}
                            {label(activity === 'heatmap' ? `${s.year}` : `${s.year}, weekly`)}
                        </div>
                        {activity === 'heatmap' ? (
                            <HeatmapYear days={s.days} palette={palette} width={inner} gap={story ? 6 : 5} months={story} monthSize={20} />
                        ) : (
                            <div style={{ display: 'flex', flexShrink: 0, padding: '14px 16px 0', borderRadius: 20, backgroundColor: light ? alpha(palette.text, 0.04) : 'rgba(0,0,0,0.2)', border: `2px solid ${glassLine}` }}>
                                <img src={activityChartUrl(activity, s.days, palette, inner - 36, chartH, false)} width={inner - 36} height={chartH} style={{ width: inner - 36, height: chartH }} alt="" />
                            </div>
                        )}
                    </div>
                ) : null}

                {/* stat tiles */}
                {show.stats ? (
                    <div style={{ display: 'flex', flexShrink: 0, flexWrap: 'wrap', width: inner, gap: story ? 18 : 14, marginTop: story ? 40 : 22 }}>
                        {tiles.map((t) => (
                            <div
                                key={t.label}
                                style={{
                                    display: 'flex', flexShrink: 0,
                                    flexDirection: 'column',
                                    justifyContent: 'space-between',
                                    width: story ? (inner - 18) / 2 : (inner - 14 * 3) / 4,
                                    minHeight: story ? 160 : 118,
                                    padding: story ? '24px 26px' : '18px 18px',
                                    borderRadius: story ? 28 : 22,
                                    backgroundColor: elite ? 'rgba(255,255,255,0.1)' : palette.tile,
                                    border: `2px solid ${elite ? 'rgba(255,255,255,0.18)' : palette.line}`,
                                }}
                            >
                                <div style={{ display: 'flex', flexShrink: 0, alignItems: 'flex-start', gap: 6, fontFamily: 'Geist', fontSize: story ? 19 : 15, fontWeight: 700, letterSpacing: 1.2, lineHeight: 1.25, textTransform: 'uppercase', color: labelColor }}>
                                    <Icon name={t.icon} color={labelColor} size={story ? 20 : 16} />
                                    <span style={{ display: 'flex', flexShrink: 0, flex: 1 }}>{t.label}</span>
                                </div>
                                <span style={{ marginTop: 10, fontFamily: font.display, fontSize: story ? 56 : fitText(t.value, font.display, (inner - 42) / 4 - 36, 42, 24), fontWeight: 700, lineHeight: 1, letterSpacing: -1, color: light ? palette.text : '#FFFFFF' }}>
                                    {t.value}
                                </span>
                            </div>
                        ))}
                    </div>
                ) : null}

                {/* badges */}
                {badges.length ? (
                    <div style={{ display: 'flex', flexShrink: 0, flexDirection: 'column', width: inner, gap: 12, marginTop: story ? 40 : 22 }}>
                        {label('Unlocked badges')}
                        <div style={{ display: 'flex', flexShrink: 0, flexWrap: 'wrap', gap: 10 }}>
                            {badges.map((b) => (
                                <div
                                    key={b}
                                    style={{
                                        display: 'flex', flexShrink: 0,
                                        alignItems: 'center',
                                        gap: 7,
                                        padding: story ? '10px 18px' : '8px 15px',
                                        borderRadius: 12,
                                        fontFamily: 'Geist',
                                        fontSize: story ? 22 : 19,
                                        fontWeight: 600,
                                        ...fill(elite, 'linear-gradient(90deg, rgba(234,179,8,0.22) 0%, rgba(249,115,22,0.22) 100%)', glass),
                                        border: `2px solid ${elite ? 'rgba(234,179,8,0.4)' : glassLine}`,
                                        color: elite ? '#FEF08A' : palette.text,
                                    }}
                                >
                                    {elite ? <Icon name="star" color="#FACC15" size={story ? 18 : 15} /> : null}
                                    {b}
                                </div>
                            ))}
                        </div>
                    </div>
                ) : null}

                <div style={{ display: 'flex', flexGrow: 1, minHeight: story ? 40 : 16, maxHeight: story ? 200 : 40 }} />

                {/* footer */}
                <div style={{ display: 'flex', flexShrink: 0, width: inner, justifyContent: 'space-between', alignItems: 'flex-end', paddingTop: story ? 26 : 18, borderTop: `2px solid ${glassLine}` }}>
                    <div style={{ display: 'flex', flexShrink: 0, flexDirection: 'column', gap: 4, fontFamily: 'Geist' }}>
                        <span style={{ fontSize: story ? 19 : 16, color: alpha(palette.text, 0.5) }}>{`Your ${s.year} in code`}</span>
                        <span style={{ fontSize: story ? 30 : 25, fontWeight: 800, color: palette.accent }}>DevRecap.site</span>
                        {elite ? <span style={{ fontSize: story ? 17 : 14, fontWeight: 800, letterSpacing: 3, color: '#EAB308' }}>VERIFIED PRO</span> : null}
                    </div>
                    {show.qr && qr ? <Qr qr={qr} size={story ? 140 : 104} palette={palette} /> : null}
                </div>
            </div>
        </div>
    );
}
