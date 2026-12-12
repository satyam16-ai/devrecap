'use client';
/* eslint-disable @next/next/no-img-element -- server-rendered card images and GitHub avatars */
import { useEffect, useRef, useState } from 'react';
import { ArrowClockwise } from '@phosphor-icons/react';
import type { ReplayProfile } from '@/lib/cards/replay';

// A real public year, replayed: the contribution graph fills week by week, the numbers
// count up, then the Classic card made from the same data prints out.

type Phase = 'idle' | 'read' | 'scan' | 'stats' | 'card' | 'done';
const ORDER: Phase[] = ['idle', 'read', 'scan', 'stats', 'card', 'done'];
const SCAN_MS = 2600;
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const fmt = (n: number) => n.toLocaleString('en-US');

function dayLabel(iso: string) {
    const d = new Date(iso + 'T00:00:00Z');
    return MONTHS[d.getUTCMonth()].slice(0, 3) + ' ' + d.getUTCDate();
}

// The whole section. The data comes from /api/replay after the page loads, so the landing
// page stays static; until then a placeholder holds the same space.
export function ReplaySection() {
    const [profiles, setProfiles] = useState<ReplayProfile[] | null>(null);
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        const ctrl = new AbortController();
        fetch('/api/replay', { signal: ctrl.signal })
            .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
            .then((d: { profiles?: ReplayProfile[] }) => (d.profiles?.length ? setProfiles(d.profiles) : setFailed(true)))
            .catch((e: unknown) => {
                if (!(e instanceof DOMException && e.name === 'AbortError')) setFailed(true);
            });
        return () => ctrl.abort();
    }, []);

    if (failed) return null;
    return (
        <section className="section wrap" id="how-it-works">
            <div data-reveal>
                <h2>Watch a year turn into a card.</h2>
                <p>We read a public profile, find the streaks and milestones, then design the card. Real data, replayed in seconds.</p>
            </div>
            {profiles ? <YearReplay profiles={profiles} /> : <Placeholder />}
        </section>
    );
}

function Placeholder() {
    return (
        <div className="replay" aria-busy="true">
            <div className="replay-pick" aria-hidden="true">
                <span className="ghost" />
                <span className="ghost" />
                <span className="ghost" />
            </div>
            <div className="replay-stage idle">
                <div className="replay-data">
                    <div className="replay-who">
                        <span className="ghost-avatar" />
                        <div>
                            <b>Loading a public profile</b>
                            <span className="replay-status">Reading github.com</span>
                        </div>
                    </div>
                    <div className="replay-count">
                        <span>0</span>
                        <small>contributions this year</small>
                    </div>
                    <div className="replay-grid" style={{ gridTemplateColumns: 'repeat(53, 1fr)' }} aria-hidden="true">
                        {Array.from({ length: 371 }, (_, i) => (
                            <i key={i} />
                        ))}
                    </div>
                    <dl className="replay-stats">
                        {['Longest streak', 'Active days', 'Busiest day', 'Consistency'].map((l) => (
                            <div key={l}>
                                <dt>{l}</dt>
                                <dd>-</dd>
                            </div>
                        ))}
                    </dl>
                </div>
                <div className="replay-card">
                    <div className="slot">
                        <span>Your card prints here</span>
                    </div>
                </div>
            </div>
        </div>
    );
}

function YearReplay({ profiles }: { profiles: ReplayProfile[] }) {
    const [index, setIndex] = useState(0);
    const [timeline, setPhase] = useState<Phase>('idle');
    const [run, setRun] = useState(0);
    const [visible, setVisible] = useState(false);
    const [reduced, setReduced] = useState(false);
    const [held, setHeld] = useState(false); // the visitor picked a profile: stop rotating
    const stage = useRef<HTMLDivElement>(null);
    const counter = useRef<HTMLSpanElement>(null);
    const month = useRef<HTMLSpanElement>(null);
    const p = profiles[index];

    useEffect(() => {
        const media = matchMedia('(prefers-reduced-motion: reduce)');
        const sync = () => setReduced(media.matches);
        sync();
        media.addEventListener('change', sync);
        const el = stage.current;
        if (!el) return () => media.removeEventListener('change', sync);
        const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.35 });
        io.observe(el);
        return () => {
            io.disconnect();
            media.removeEventListener('change', sync);
        };
    }, []);

    // The timeline: a handful of phase changes, the per-frame counting goes straight to the DOM
    useEffect(() => {
        if (!p) return;
        const write = (n: number, m: string) => {
            if (counter.current) counter.current.textContent = fmt(n);
            if (month.current) month.current.textContent = m;
        };
        if (reduced) {
            // no timeline: the render shows the finished state, only the counter needs its value
            write(p.total, 'Full year');
            return;
        }
        if (!visible) return;
        const timers: number[] = [];
        let frame = 0;
        const at = (ms: number, fn: () => void) => timers.push(window.setTimeout(fn, ms));
        write(0, 'January');
        at(0, () => setPhase('read'));
        at(900, () => {
            setPhase('scan');
            const start = performance.now();
            // cumulative totals by day, so the counter matches the cells lighting up
            const sums: number[] = [];
            p.counts.reduce((acc, c, i) => (sums[i] = acc + c), 0);
            const tick = (now: number) => {
                // the first frame's timestamp can be slightly before `start`
                const t = Math.min(1, Math.max(0, (now - start) / SCAN_MS));
                const day = Math.min(p.counts.length - 1, Math.floor(t * p.counts.length));
                const date = new Date(Date.UTC(p.year, 0, 1 + day));
                write(t >= 1 ? p.total : sums[day], MONTHS[date.getUTCMonth()]);
                if (t < 1) frame = requestAnimationFrame(tick);
            };
            frame = requestAnimationFrame(tick);
        });
        at(900 + SCAN_MS + 200, () => setPhase('stats'));
        at(900 + SCAN_MS + 1500, () => setPhase('card'));
        at(900 + SCAN_MS + 2600, () => setPhase('done'));
        if (!held && profiles.length > 1) at(900 + SCAN_MS + 7600, () => setIndex((i) => (i + 1) % profiles.length));
        return () => {
            timers.forEach(clearTimeout);
            cancelAnimationFrame(frame);
        };
    }, [p, visible, reduced, run, held, profiles.length]);

    if (!p) return null;
    const phase: Phase = reduced ? 'done' : timeline;
    const reached = (x: Phase) => ORDER.indexOf(phase) >= ORDER.indexOf(x);
    const status =
        phase === 'idle' || phase === 'read'
            ? `Reading github.com/${p.user}`
            : phase === 'scan'
              ? 'Counting every contribution'
              : phase === 'stats'
                ? 'Finding streaks and milestones'
                : phase === 'card'
                  ? 'Designing the card'
                  : 'Card ready';
    const stats = [
        { label: 'Longest streak', value: `${fmt(p.longestStreak)} days` },
        { label: 'Active days', value: fmt(p.activeDays) },
        { label: 'Busiest day', value: p.best ? `${fmt(p.best.count)} on ${dayLabel(p.best.date)}` : '-' },
        { label: 'Consistency', value: `${p.consistency}%, ${p.rank}` },
    ];
    const weeks = Math.ceil((p.offset + p.levels.length) / 7);

    return (
        <div className="replay" ref={stage}>
            <div className="replay-pick" role="group" aria-label="Replay a developer's year">
                {profiles.map((x, i) => (
                    <button
                        key={x.user}
                        aria-pressed={i === index}
                        onClick={() => {
                            setHeld(true);
                            setIndex(i);
                            setRun((r) => r + 1);
                        }}
                    >
                        <img src={x.avatar} alt="" width={22} height={22} />@{x.user}
                    </button>
                ))}
                <button
                    className="replay-again"
                    aria-label="Replay"
                    disabled={reduced || (phase !== 'done' && phase !== 'idle')}
                    onClick={() => setRun((r) => r + 1)}
                >
                    <ArrowClockwise />
                </button>
            </div>

            <div className={'replay-stage ' + phase + (reduced ? ' still' : '')}>
                <div className="replay-data">
                    <div className="replay-who">
                        <img src={p.avatar} alt="" width={52} height={52} />
                        <div>
                            <b>{p.name}</b>
                            <span className="replay-status" aria-live="polite" key={status}>
                                {status}
                            </span>
                        </div>
                    </div>

                    <div className="replay-count">
                        <span ref={counter}>{reduced ? fmt(p.total) : '0'}</span>
                        <small>
                            contributions in {p.year}, <span ref={month}>{reduced ? 'Full year' : 'January'}</span>
                        </small>
                    </div>

                    <div
                        className={'replay-grid ' + (reached('scan') ? 'lit' : '')}
                        style={{ gridTemplateColumns: `repeat(${weeks}, 1fr)` }}
                        role="img"
                        aria-label={`${p.name}'s ${p.year} contribution graph: ${fmt(p.total)} contributions on ${fmt(p.activeDays)} days`}
                    >
                        {Array.from({ length: p.offset }, (_, i) => (
                            <i key={'pad' + i} className="pad" />
                        ))}
                        {[...p.levels].map((l, i) => (
                            <i
                                key={i}
                                data-l={l}
                                style={{ '--w': Math.floor((i + p.offset) / 7) } as React.CSSProperties}
                            />
                        ))}
                    </div>

                    <dl className="replay-stats">
                        {stats.map((s, i) => (
                            <div key={s.label} style={{ '--i': i } as React.CSSProperties} className={reached('stats') ? 'on' : ''}>
                                <dt>{s.label}</dt>
                                <dd>{s.value}</dd>
                            </div>
                        ))}
                    </dl>
                </div>

                <div className="replay-card">
                    <div className="slot" aria-hidden={!reached('card')}>
                        <span>{reached('card') ? '' : 'Your card prints here'}</span>
                    </div>
                    <img
                        className={reached('card') ? 'printed' : ''}
                        src={p.card}
                        srcSet={p.cardSet}
                        sizes="(max-width: 900px) 80vw, 420px"
                        alt={`${p.name}'s ${p.year} Classic card`}
                        loading="lazy"
                        decoding="async"
                        key={p.user}
                    />
                </div>
            </div>
        </div>
    );
}
