import type { RecapStats } from '@/lib/stats/types';
import {
    Avatar,
    Background,
    Footer,
    Heatmap,
    displayName,
    fmt,
    fmtCompact,
    platformLabel,
    type TemplateProps,
} from '../parts';
import { alpha, mix } from '../color';

interface Round {
    label: string;
    a: number;
    b: number;
    lowerWins?: boolean;
    format?: (n: number) => string;
}

function highlight(s: RecapStats, key: string) {
    return s.highlights.find((h) => h.key === key)?.value ?? 0;
}

export function battleRounds(a: RecapStats, b: RecapStats): Round[] {
    const rounds: Round[] = [
        { label: a.totalLabel === 'submissions' ? 'Submissions' : 'Contributions', a: a.total, b: b.total },
        { label: 'Active days', a: a.activeDays, b: b.activeDays },
        { label: 'Longest streak', a: a.longestStreak, b: b.longestStreak, format: (n) => `${fmt(n)}d` },
        { label: 'Best day', a: a.busiestDay?.count ?? 0, b: b.busiestDay?.count ?? 0 },
    ];
    if (a.platform === 'leetcode') {
        rounds.push({ label: 'Problems solved', a: highlight(a, 'solved'), b: highlight(b, 'solved') });
        rounds.push({ label: 'Hard solved', a: highlight(a, 'hard'), b: highlight(b, 'hard') });
    } else {
        rounds.push({ label: 'Pull requests', a: highlight(a, 'pullRequests'), b: highlight(b, 'pullRequests') });
        rounds.push({ label: 'Stars earned', a: highlight(a, 'stars'), b: highlight(b, 'stars') });
    }
    return rounds;
}

export function battleScore(rounds: Round[]): [number, number] {
    let x = 0;
    let y = 0;
    for (const r of rounds) {
        if (r.a === r.b) continue;
        const aWins = r.lowerWins ? r.a < r.b : r.a > r.b;
        if (aWins) x++;
        else y++;
    }
    return [x, y];
}

// Versus: two developers, six rounds, colour follows the person
export function Versus({ w, h, story, config, palette, font, stats, avatars, qr, bgImage }: TemplateProps) {
    const [A, B] = stats;
    const pad = 64;
    const inner = w - pad * 2;
    const [ca, cb] = palette.vs;
    const rounds = battleRounds(A, B);
    const [sa, sb] = battleScore(rounds);
    const nameA = displayName(A);
    const nameB = displayName(B);
    const half = (inner - 40) / 2;
    const mid = 210; // round label column
    const side = (inner - mid) / 2;
    const barMax = side - 130;
    const rowGap = story ? 26 : 12;

    const person = (s: RecapStats, name: string, avatar: string | null, color: string, align: 'flex-start' | 'flex-end') => (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: align, gap: 14, width: half }}>
            {config.show.avatar ? (
                <div style={{ display: 'flex', padding: 5, borderRadius: 200, border: `5px solid ${color}` }}>
                    <Avatar src={avatar} size={story ? 150 : 104} palette={palette} name={name} ring={false} />
                </div>
            ) : null}
            <span
                style={{
                    fontFamily: font.display,
                    fontSize: 40,
                    fontWeight: 700,
                    letterSpacing: -1,
                    maxWidth: half,
                    overflow: 'hidden',
                    whiteSpace: 'nowrap',
                    textOverflow: 'ellipsis',
                }}
            >
                {name}
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div style={{ width: 16, height: 16, borderRadius: 4, backgroundColor: color }} />
                <span style={{ fontFamily: 'Geist Mono', fontSize: 22, color: palette.muted }}>@{s.username}</span>
            </div>
        </div>
    );

    const ramp = (c: string): [string, string, string, string] => [
        mix(palette.bg[0], c, 0.45),
        mix(palette.bg[0], c, 0.65),
        mix(palette.bg[0], c, 0.83),
        c,
    ];

    return (
        <div style={{ width: w, height: h, display: 'flex', position: 'relative', fontFamily: font.body, color: palette.text }}>
            <Background palette={palette} w={w} h={h} bgImage={bgImage} />
            <div style={{ position: 'absolute', left: pad, top: pad, width: inner, height: h - pad * 2, display: 'flex', flexDirection: 'column' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontFamily: 'Geist Mono', fontSize: 22, letterSpacing: 4, color: palette.muted }}>
                        {`${platformLabel(A.platform).toUpperCase()} BATTLE ${A.year}`}
                    </span>
                    <span style={{ fontFamily: 'Geist Mono', fontSize: 22, color: palette.muted }}>{`${rounds.length} rounds`}</span>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: story ? 72 : 36, position: 'relative' }}>
                    {person(A, nameA, avatars[0], ca, 'flex-start')}
                    {person(B, nameB, avatars[1], cb, 'flex-end')}
                    <div
                        style={{
                            position: 'absolute',
                            left: inner / 2 - 60,
                            top: config.show.avatar ? (story ? 40 : 18) : -10,
                            width: 120,
                            height: 120,
                            borderRadius: 120,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            backgroundColor: palette.accent,
                            color: palette.onAccent,
                            fontFamily: font.display,
                            fontWeight: 800,
                            fontSize: 44,
                            letterSpacing: -1,
                        }}
                    >
                        VS
                    </div>
                </div>

                {/* score */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 40, marginTop: story ? 64 : 24 }}>
                    <span style={{ fontFamily: font.display, fontSize: story ? 150 : 100, fontWeight: 800, lineHeight: 1, color: sa >= sb ? palette.text : palette.muted }}>{sa}</span>
                    <span style={{ fontFamily: 'Geist Mono', fontSize: 24, color: palette.muted, textAlign: 'center', width: 220 }}>
                        {sa === sb ? 'A dead heat' : `${sa > sb ? nameA.split(' ')[0] : nameB.split(' ')[0]} takes it`}
                    </span>
                    <span style={{ fontFamily: font.display, fontSize: story ? 150 : 100, fontWeight: 800, lineHeight: 1, color: sb >= sa ? palette.text : palette.muted }}>{sb}</span>
                </div>

                {/* rounds: value + bar | label | bar + value */}
                {config.show.stats ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: rowGap, marginTop: story ? 64 : 30 }}>
                        {rounds.map((r) => {
                            const max = Math.max(r.a, r.b, 1);
                            const aWins = r.a !== r.b && (r.lowerWins ? r.a < r.b : r.a > r.b);
                            const bWins = r.a !== r.b && !aWins;
                            const f = r.format ?? fmtCompact;
                            return (
                                <div key={r.label} style={{ display: 'flex', alignItems: 'center', height: story ? 52 : 40 }}>
                                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 14, width: side }}>
                                        <span style={{ fontFamily: font.display, fontSize: story ? 38 : 32, fontWeight: aWins ? 800 : 500, color: aWins ? palette.text : palette.muted }}>{f(r.a)}</span>
                                        <div style={{ display: 'flex', justifyContent: 'flex-end', width: barMax }}>
                                            <div style={{ width: Math.max(6, (barMax * r.a) / max), height: story ? 22 : 18, borderRadius: 4, backgroundColor: aWins || !bWins ? ca : alpha(ca, 0.5) }} />
                                        </div>
                                    </div>
                                    <div style={{ display: 'flex', justifyContent: 'center', width: mid, fontFamily: 'Geist Mono', fontSize: story ? 21 : 18, color: palette.muted }}>{r.label}</div>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 14, width: side }}>
                                        <div style={{ display: 'flex', width: barMax }}>
                                            <div style={{ width: Math.max(6, (barMax * r.b) / max), height: story ? 22 : 18, borderRadius: 4, backgroundColor: bWins || !aWins ? cb : alpha(cb, 0.5) }} />
                                        </div>
                                        <span style={{ fontFamily: font.display, fontSize: story ? 38 : 32, fontWeight: bWins ? 800 : 500, color: bWins ? palette.text : palette.muted }}>{f(r.b)}</span>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                ) : null}

                {config.show.heatmap ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: story ? 24 : 14, marginTop: story ? 64 : 30 }}>
                        {[
                            { s: A, c: ca },
                            { s: B, c: cb },
                        ].map(({ s, c }) => (
                            <div key={s.username} style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
                                <div style={{ width: 16, height: 16, borderRadius: 4, backgroundColor: c }} />
                                <Heatmap days={s.days} palette={palette} width={inner - 34} gap={story ? 4 : 3} months={false} ramp={ramp(c)} />
                            </div>
                        ))}
                    </div>
                ) : null}

                <div style={{ display: 'flex', flexGrow: 1, minHeight: 28 }} />
                <Footer config={config} palette={palette} qr={qr} quoteFont={font.display} qrSize={story ? 140 : 112} />
            </div>
        </div>
    );
}
