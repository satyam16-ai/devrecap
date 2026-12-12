/* eslint-disable @next/next/no-img-element -- rasterized by next/og */
import { Fragment, isValidElement, type CSSProperties, type ReactNode } from 'react';
import {
    Background,
    Mark,
    Avatar,
    HeatmapYear,
    Qr,
    consistencyScore,
    rankFor,
    smartBio,
    safeText,
    fmt,
    fmtCompact,
    displayName,
    platformLabel,
    type TemplateProps,
} from '../parts';
import { artwork } from '../art';
import { metrics } from '../metrics';
import { activityChartUrl } from '../charts';
import { iconUrl } from '../icons';
import { alpha, mix } from '../color';
import { fitText } from '../fonts';
import { battleRounds, battleScore } from '../rounds';

const mono = 'Geist Mono';
function block(x: number, y: number, width: number, height: number, children: ReactNode, style: CSSProperties = {}) {
    // Satori lays out a JSX fragment as an extra row. Give the flex parent its actual children.
    if (isValidElement<{ children: ReactNode }>(children) && children.type === Fragment) children = children.props.children;
    return (
        <div
            style={{
                display: 'flex',
                position: 'absolute',
                left: x,
                top: y,
                width,
                height,
                alignItems: 'center',
                overflow: 'hidden',
                ...style,
            }}
        >
            {children}
        </div>
    );
}
function line(
    text: string,
    width: number,
    max: number,
    family: string,
    color: string,
    weight: 400 | 700 | 800 = 700,
    center = false,
) {
    return (
        <div
            style={{
                display: 'flex',
                width,
                justifyContent: center ? 'center' : 'flex-start',
                fontFamily: family,
                fontWeight: weight,
                color,
                fontSize: fitText(text, family, width, max, 10),
                whiteSpace: 'nowrap',
                lineHeight: 1.16,
            }}
        >
            {text}
        </div>
    );
}
export function Collection({ w, h, config: c, font, palette: p, story, stats, avatars, qr, bgImage }: TemplateProps) {
    const s = stats[0],
        id = c.template,
        show = c.show;
    const a = c.elite ? '#ffcd70' : p.accent,
        fg = p.text,
        muted = p.muted,
        base = p.bg[1],
        display = font.display;
    const dark = p.mode === 'dark';
    const glass = alpha(base, 0.85);
    const tile = { border: '2px solid ' + alpha(fg, 0.23), backgroundColor: glass, borderRadius: 30 };
    const text = (
        x: number,
        y: number,
        width: number,
        height: number,
        value: string,
        max: number,
        color = fg,
        family = display,
        center = false,
    ) => block(x, y, width, height, line(value, width, max, family, color, 700, center));
    const name = displayName(s).slice(0, 30);
    const total = fmt(s.total),
        unit = s.totalLabel.toUpperCase();
    const score = consistencyScore(s);
    const heroWidth = 930;

    const image = (src: string, width: number, height: number) => <img alt="" src={src} width={width} height={height} />;
    function identity(x: number, y: number, width: number, center = false, index = 0) {
        const user = stats[index],
            d = displayName(user).slice(0, 28),
            size = center ? 162 : 114;
        return (
            <>
                {show.avatar
                    ? block(
                          center ? x + (width - size) / 2 : x,
                          y,
                          size,
                          size,
                          <Avatar palette={p} src={avatars[index]} size={size} name={d} />,
                      )
                    : null}
                {block(
                    x + (show.avatar && !center ? 136 : 0),
                    y + (center && show.avatar ? 172 : 0),
                    width - (show.avatar && !center ? 136 : 0),
                    118,
                    <>
                        {line(d, width - (show.avatar && !center ? 136 : 0), 54, display, fg, 700, center)}
                        {line('@' + user.username, width - (show.avatar && !center ? 136 : 0), 30, mono, muted, 400, center)}
                    </>,
                    { flexDirection: 'column', justifyContent: 'center', gap: 7 },
                )}
            </>
        );
    }
    const badge = (x: number, y: number, value: string, width = 250) =>
        block(x, y, width, 62, line(value, width - 32, 27, mono, a, 700, true), {
            backgroundColor: alpha(base, 0.89),
            borderRadius: 40,
            justifyContent: 'center',
            border: '2px solid ' + alpha(a, 0.6),
        });
    const number = (x: number, y: number, width: number, size: number, center = false, ink = fg) => (
        <>
            {text(x, y, width, size * 1.19, total, size, ink, display, center)}
            {text(x, y + size * 1.16, width, 49, unit, 33, ink, mono, center)}
        </>
    );
    const head = block(
        68,
        49,
        944,
        52,
        <>
            <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
                {image(iconUrl(s.platform === 'github' ? 'github-logo' : 'code', fg), 46, 46)}
                {platformLabel(s.platform)} / {s.year}
            </div>
            <span>
                {id === 'orbit' ? 'COSMIC' : id === 'cli' ? 'TERMINAL PRO' : id.toUpperCase()} {c.elite ? '• GOLD' : ''}
            </span>
        </>,
        { fontFamily: mono, fontSize: 27, letterSpacing: 2, justifyContent: 'space-between' },
    );
    function face() {
        switch (id) {
            case 'signature':
                return (
                    <>
                        {identity(74, 152, 700)}
                        {badge(748, 172, rankFor(score).toUpperCase())}
                        {number(75, 321, 930, 211)}
                        {text(75, 630, 920, 60, s.persona, 40, a)}
                    </>
                );
            case 'obsidian':
                return (
                    <>
                        {identity(180, 146, 720, true)}
                        {number(75, 458, 930, 157, true, a)}
                        {block(120, 711, 840, 2, '', { backgroundColor: a })}
                    </>
                );
            case 'hologram':
                return (
                    <>
                        {identity(75, 150, 850)}
                        {block(
                            75,
                            364,
                            930,
                            324,
                            <>
                                {line(total, 880, 170, display, '#101019', 800, true)}
                                {line(unit + '   /   ' + s.year, 880, 32, mono, '#101019', 700, true)}
                            </>,
                            {
                                backgroundColor: 'rgba(255,255,255,.73)',
                                transform: 'rotate(-6deg)',
                                flexDirection: 'column',
                                justifyContent: 'center',
                                borderRadius: 35,
                            },
                        )}
                    </>
                );
            case 'circuit':
                return (
                    <>
                        {identity(75, 144, 660)}
                        {block(
                            75,
                            320,
                            932,
                            335,
                            <>
                                {line('SYS.01   /   ' + unit, 550, 31, mono, a)}
                                {line(total, 550, 152, display, fg)}
                            </>,
                            {
                                ...tile,
                                flexDirection: 'column',
                                justifyContent: 'center',
                                paddingLeft: 42,
                                alignItems: 'flex-start',
                            },
                        )}
                        {show.stats ? ring(700, 350, 270) : null}
                        {text(75, 662, 930, 58, '// ' + s.persona, 32, a, mono)}
                    </>
                );
            case 'cli':
                return (
                    <>
                        {block(70, 143, 940, 568, '', { ...tile, borderRadius: 12 })}
                        {text(101, 160, 860, 68, '●  ●  ●     ~/recap.sh', 33, a, mono)}
                        {identity(104, 252, 830)}
                        {text(105, 385, 860, 60, '$ git log --year=' + s.year, 37, fg, mono)}
                        {text(105, 451, 860, 118, '> ' + total, 99, a)}
                        {text(105, 588, 860, 55, unit + '  /  ' + s.persona, 38, a, mono)}
                    </>
                );
            case 'minimal':
                return (
                    <>
                        {text(70, 143, 940, 117, name, 93)}
                        {text(73, 270, 705, 56, '@' + s.username, 36, muted, mono)}
                        {block(70, 370, 940, 3, '', { backgroundColor: fg })}
                        {number(70, 399, 678, 191)}
                        {show.avatar
                            ? block(778, 428, 220, 220, <Avatar src={avatars[0]} name={name} palette={p} size={220} />)
                            : null}
                    </>
                );
            case 'tiles':
                return (
                    <>
                        {block(64, 146, 952, 185, '', tile)}
                        {identity(100, 185, 852)}
                        {block(64, 355, 596, 350, '', tile)}
                        {number(90, 395, 540, 147, true, a)}
                        {block(680, 355, 336, 350, '', tile)}
                        {show.stats ? ring(703, 382, 290) : text(697, 445, 303, 140, String(s.year), 84, a, display, true)}
                    </>
                );
            case 'arcade':
                return (
                    <>
                        {identity(75, 140, 700)}
                        {badge(747, 169, 'PLAYER 01')}
                        {text(74, 315, 940, 162, total, 132, a, display, true)}
                        {text(74, 480, 940, 70, unit + '  /  XP', 35, fg, mono, true)}
                        {text(74, 610, 940, 70, '★  ' + s.persona.toUpperCase() + '  ★', 32, a, display, true)}
                    </>
                );
            case 'manga':
                return (
                    <>
                        {identity(75, 134, 660)}
                        {block(65, 396, 950, 185, line(total + ' ' + unit, 950, 116, display, base, 800, true), {
                            transform: 'rotate(-17deg)',
                        })}
                        {badge(651, 634, s.persona, 355)}
                    </>
                );
            case 'champion':
                return (
                    <>
                        {block(56, 139, 968, 561, '', { backgroundColor: alpha(base, 0.76), border: '4px solid ' + a })}
                        {identity(72, 174, 470, true)}
                        {number(550, 250, 420, 150, true)}
                        {text(85, 563, 910, 113, s.persona.toUpperCase(), 88, a, display, true)}
                    </>
                );
            case 'wrapped':
                return (
                    <>
                        {block(50, 129, 760, 560, '', { backgroundColor: base, borderRadius: 40 })}
                        {text(84, 162, 690, 78, '@' + s.username, 49, a, mono)}
                        {number(80, 260, 676, 204)}
                        {text(84, 583, 680, 74, 'A year of ' + s.persona.toLowerCase() + ' energy', 42, fg)}
                        {show.avatar
                            ? block(810, 443, 182, 182, <Avatar src={avatars[0]} name={name} palette={p} size={182} />)
                            : null}
                    </>
                );
            default:
                return (
                    <>
                        {identity(72, 162, 618)}
                        {number(72, 383, 658, 204)}
                        {badge(73, 681, s.persona, 340)}
                    </>
                );
        }
    }
    function ring(x: number, y: number, size: number) {
        return block(
            x,
            y,
            size,
            size,
            <>
                <svg width={size} height={size} viewBox="0 0 100 100">
                    <circle cx={50} cy={50} r={44} fill="none" stroke={alpha(fg, 0.14)} strokeWidth={6} />
                    <circle
                        cx={50}
                        cy={50}
                        r={44}
                        stroke={a}
                        strokeWidth={6}
                        strokeDasharray={`${score * 2.7646} 280`}
                        fill="none"
                        transform="rotate(-90 50 50)"
                    />
                </svg>
                {text(0, size * 0.28, size, size * 0.31, score + '%', 58, a, 'Geist', true)}
                {text(0, size * 0.6, size, 32, 'CONSISTENCY', 19, muted, mono, true)}
            </>,
        );
    }
    function activity(i: number, x: number, y: number, width: number, height: number) {
        const days = stats[i].days;
        return block(
            x,
            y,
            width,
            height,
            c.activity === 'heatmap' ? (
                <HeatmapYear days={days} palette={p} width={width} months={false} gap={4} />
            ) : (
                image(activityChartUrl(c.activity, days, p, width, height - 4), width, height - 4)
            ),
        );
    }
    const data =
        s.platform === 'github' ? s.highlights.find((t) => t.key === 'commits') : s.highlights.find((t) => t.key === 'solved');
    const selected = metrics(s).find((m) => m.key === c.metric);
    const facts = [
        [fmt(s.activeDays), 'ACTIVE DAYS'],
        [fmt(s.longestStreak) + 'd', 'BEST STREAK'],
        selected
            ? [selected.value, selected.label.toUpperCase()]
            : [
                  data ? fmtCompact(data.value) : score + '%',
                  data ? (s.platform === 'github' ? 'COMMITS' : 'SOLVED · ALL TIME') : 'CONSISTENCY',
              ],
    ];
    const barY = story ? 974 : 780;
    const inverted = ['obsidian', 'cli', 'minimal', 'tiles', 'champion'].includes(id);
    const decorated = ['tiles', 'champion', 'arcade', 'cli'].includes(id);
    const detail =
        show.breakdown && s.breakdown.length
            ? s.breakdown
                  .slice(0, 3)
                  .map((t) => safeText(t.label).slice(0, 16) + ' ' + Math.round(t.share * 100) + '%')
                  .join('   /   ')
            : '';
    const bio = safeText(c.about || smartBio(s, score));
    const mid = show.bio ? bio : '';
    const badges = show.badges ? s.badges.slice(0, 3).join('   /   ') : '';
    const recap = (
        <>
            {face()}
            {story && show.bio ? text(75, 794, 930, 94, mid, 39) : null}
            {show.heatmap ? activity(0, 75, barY + (inverted && show.stats ? 158 : 0), heroWidth, 142) : null}
            {show.stats
                ? block(
                      75,
                      barY + (inverted || !show.heatmap ? 0 : 161),
                      930,
                      132,
                      facts.map(([value, label], i) => (
                          <div
                              key={label}
                              style={{
                                  display: 'flex',
                                  width: decorated ? 298 : 310,
                                  height: 132,
                                  backgroundColor: decorated ? alpha(fg, 0.09) : 'transparent',
                                  borderRadius: id === 'tiles' ? 26 : 0,
                                  marginRight: decorated ? 12 : 0,
                                  justifyContent: 'center',
                                  flexDirection: 'column',
                                  alignItems: 'center',
                                  borderLeft: i ? '2px solid ' + p.line : 'none',
                                  gap: 6,
                              }}
                          >
                              {line(value, 296, 61, display, fg, 700, true)}
                              {line(label, 292, 24, mono, muted, 400, true)}
                          </div>
                      )),
                  )
                : null}
            {!story ? (
                <>
                    {text(75, 1080, 930, 38, [detail, badges].filter(Boolean).join('  /  '), 26, a, mono, true)}
                    {text(75, 1119, 930, 34, mid, 25, muted, 'Geist', true)}
                </>
            ) : null}
            {story ? (
                <>
                    {text(75, 1283, 930, 60, detail, 32, a, mono, true)}
                    {show.breakdown
                        ? block(
                              75,
                              1362,
                              930,
                              21,
                              s.breakdown.map((item, i) => (
                                  <div key={i} style={{ width: item.share * 930, height: 21, backgroundColor: item.color }} />
                              )),
                              { borderRadius: 10 },
                          )
                        : null}
                    {show.badges ? text(75, 1410, 930, 74, badges || s.persona, 40, a, display, true) : null}
                    {show.stats ? (
                        <>
                            {text(
                                75,
                                1522,
                                930,
                                58,
                                'ACTIVE DAYS  /  ' + score + '%    •    ' + rankFor(score).toUpperCase(),
                                33,
                                muted,
                                mono,
                            )}
                            {block(75, 1609, 930, 20, <div style={{ width: 9.3 * score, height: 20, backgroundColor: a }} />, {
                                backgroundColor: p.line,
                                borderRadius: 10,
                            })}
                        </>
                    ) : null}
                </>
            ) : null}
        </>
    );
    function battle() {
        const rounds = battleRounds(stats[0], stats[1], false),
            [left, right] = battleScore(rounds),
            arena = id === 'arena';
        return (
            <>
                {identity(74, 152, 410, true)}
                {identity(596, 152, 410, true, 1)}
                {text(411, 170, 258, 100, 'VS', 71, a, display, true)}
                {text(74, 448, 932, 149, left + '   –   ' + right, 132, fg, display, true)}
                {text(
                    74,
                    607,
                    932,
                    58,
                    left === right ? 'DRAW' : 'WINNER   /   @' + stats[left > right ? 0 : 1].username,
                    38,
                    a,
                    mono,
                    true,
                )}
                {show.stats
                    ? rounds.map((r, i) => (
                          <div
                              key={r.label}
                              style={{
                                  position: 'absolute',
                                  left: 75,
                                  top: 693 + i * (story ? 108 : 62),
                                  height: story ? 85 : 55,
                                  width: 930,
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'space-between',
                                  padding: '0 24px',
                                  borderRadius: arena ? 26 : 0,
                                  backgroundColor: arena ? glass : alpha(base, 0.58),
                                  borderBottom: '1px solid ' + p.line,
                              }}
                          >
                              {line(fmtCompact(r.a), 210, 40, display, r.a > r.b ? a : fg, 700, true)}
                              {line(r.label, 438, 31, mono, muted, 400, true)}
                              {line(fmtCompact(r.b), 210, 40, display, r.b > r.a ? a : fg, 700, true)}
                          </div>
                      ))
                    : null}
                {show.heatmap ? (
                    <>
                        {activity(0, 75, story ? 1440 : 1086, 440, story ? 108 : 65)}
                        {activity(1, 565, story ? 1440 : 1086, 440, story ? 108 : 65)}
                    </>
                ) : null}
            </>
        );
    }
    const quote = safeText(c.quote);
    return (
        <div
            style={{
                width: w,
                height: h,
                position: 'relative',
                display: 'flex',
                fontFamily: font.body,
                color: fg,
                overflow: 'hidden',
                backgroundColor: base,
            }}
        >
            <Background palette={p} w={w} h={h} bgImage={null} />
            {block(
                0,
                0,
                w,
                h,
                bgImage ? (
                    <img src={bgImage} width={w} height={h} style={{ objectFit: 'cover' }} alt="" />
                ) : (
                    image(artwork(id, p, h), w, h)
                ),
                { opacity: (c.intensity ?? 100) / 100 },
            )}
            {block(0, 0, w, h, '', {
                backgroundImage: `linear-gradient(180deg, ${alpha(base, 0.87)} 0%, ${alpha(base, bgImage ? 0.57 : 0.19)} 24%, ${alpha(base, bgImage ? 0.68 : 0.03)} 40%, ${alpha(base, 0.94)} 59%, ${base} 100%)`,
            })}
            {head}
            {c.kind === 'battle' ? battle() : recap}
            {block(75, h - 188, 930, 2, '', { backgroundColor: p.line })}
            {block(
                75,
                h - 165,
                775,
                120,
                <>
                    {quote ? line(quote, 766, 34, font.body, fg) : null}
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: 30, fontWeight: 700 }}>
                        <Mark size={35} palette={p} />
                        DevRecap{' '}
                        <span style={{ fontFamily: mono, fontSize: 23, color: muted, marginLeft: 22 }}>{s.year} EDITION</span>
                    </div>
                </>,
                { flexDirection: 'column', alignItems: 'flex-start', justifyContent: 'center', gap: 12 },
            )}
            {qr ? block(882, h - 161, 120, 120, <Qr qr={qr} size={118} palette={p} />) : null}
            {block(20, 20, w - 40, h - 40, '', { border: '3px solid ' + alpha(c.elite ? a : fg, 0.44), borderRadius: 40 })}
            {c.border === 'double' || c.elite
                ? block(32, 32, w - 64, h - 64, '', { border: '2px solid ' + alpha(a, 0.58), borderRadius: 30 })
                : null}
            {c.border === 'corners'
                ? [0, 1, 2, 3].map((i) => (
                      <div
                          key={i}
                          style={{
                              position: 'absolute',
                              left: i % 2 ? 958 : 22,
                              top: i < 2 ? 22 : h - 122,
                              width: 100,
                              height: 100,
                              borderLeft: '9px solid ' + a,
                              borderTop: '9px solid ' + a,
                              borderTopLeftRadius: 40,
                              transform: 'rotate(' + [0, 90, 270, 180][i] + 'deg)',
                          }}
                      />
                  ))
                : null}
            {dark ? null : block(0, 0, w, 4, '', { backgroundColor: mix(a, fg, 0.2) })}
        </div>
    );
}
