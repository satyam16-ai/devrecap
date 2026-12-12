'use client';
import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { ArrowRight, Trophy } from '@phosphor-icons/react';
import { PlatformLogo, platformName } from '@/components/brand/PlatformLogo';
import { useAuth } from '@/components/auth/AuthProvider';
import { SignInDialog } from '@/components/auth/SignInDialog';
import { money, type Board, type Card, type Position } from '@/lib/spotlight/types';

// The live top of the Spotlight leaderboard, shown in the landing hero.
// The full board, bidding and history live on /leaderboard.

const SHOWN = 10;
const two = (n: number) => String(n).padStart(2, '0');
function countdown(ms: number) {
    const s = Math.max(0, Math.floor(ms / 1000));
    return `${two(Math.floor(s / 3600))}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`;
}

function status(b: Board, now: number): { live: boolean; text: string; time?: string } {
    if (b.mode === 'off') return { live: false, text: 'Bidding is closed right now' };
    if (b.paused) return { live: false, text: 'Bidding is paused' };
    if (now < b.open) return { live: false, text: 'Bidding opens in', time: countdown(b.open - now) };
    if (now < b.close) return { live: true, text: 'Bidding closes in', time: countdown(b.close - now) };
    return { live: false, text: 'Bidding closed, confirming winners' };
}

// The holder's profile photo with a small GitHub or LeetCode badge; their initial if it won't load
function Photo({ card }: { card: Card }) {
    const [broken, setBroken] = useState(false);
    return (
        <span className="dp">
            {card.avatar && !broken ? (
                <Image src={card.avatar} alt="" width={32} height={32} sizes="32px" onError={() => setBroken(true)} />
            ) : (
                <span className="initial">{card.handle.slice(0, 1).toUpperCase()}</span>
            )}
            <span className={'badge ' + card.platform}>
                <PlatformLogo platform={card.platform} size={10} />
            </span>
        </span>
    );
}

function Slot({ p }: { p: Position }) {
    const price = (
        <span className="price">
            {p.highest ? 'Top bid' : 'Bids from'}
            <strong key={p.highest || p.minimum}>{money(p.highest || p.minimum)}</strong>
        </span>
    );
    return (
        <li className={'board-slot rank-' + p.position} style={{ '--i': p.position } as CSSProperties}>
            <b>#{p.position}</b>
            {p.card ? (
                <Link
                    className="who"
                    href={'/u/' + p.card.platform + '/' + encodeURIComponent(p.card.handle)}
                    title={'@' + p.card.handle + ' on ' + platformName(p.card.platform)}
                >
                    <Photo key={p.card.id} card={p.card} />
                    <span className="id">
                        <span>@{p.card.handle}</span>
                        <small>{platformName(p.card.platform)}</small>
                    </span>
                </Link>
            ) : (
                <span className="who open">
                    <span className="dp" aria-hidden />
                    <span className="id">
                        <span>Open spot</span>
                    </span>
                </span>
            )}
            {price}
        </li>
    );
}

export function HeroBoard() {
    const { user, loading } = useAuth();
    const [board, setBoard] = useState<Board | null>(null);
    const [failed, setFailed] = useState(false);
    const [now, setNow] = useState(0);
    const [signIn, setSignIn] = useState(false);
    const offset = useRef(0); // server clock minus local clock, so every visitor sees the same deadline

    useEffect(() => {
        let alive = true;
        const ctrl = new AbortController();
        const load = () => {
            if (document.hidden) return;
            fetch('/api/spotlight', { cache: 'no-store', signal: ctrl.signal })
                .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
                .then((b: Board) => {
                    if (!alive) return;
                    offset.current = b.now - Date.now();
                    setBoard(b);
                    setNow(b.now);
                    setFailed(false);
                })
                .catch((e: unknown) => {
                    if (alive && !(e instanceof DOMException && e.name === 'AbortError')) setFailed(true);
                });
        };
        load();
        const poll = setInterval(load, 60_000);
        const tick = setInterval(() => setNow(Date.now() + offset.current), 1000);
        document.addEventListener('visibilitychange', load);
        return () => {
            alive = false;
            ctrl.abort();
            clearInterval(poll);
            clearInterval(tick);
            document.removeEventListener('visibilitychange', load);
        };
    }, []);

    const s = board ? status(board, now) : null;

    return (
        <section className="board" aria-labelledby="board-title" aria-busy={!board && !failed}>
            {board?.mode === 'test' ? <span className="board-tag">Test mode</span> : null}
            <div className="board-head">
                <h2 id="board-title">
                    <Trophy weight="fill" size={18} aria-hidden /> Spotlight leaderboard
                </h2>
                <p className="board-status">
                    {s ? (
                        <>
                            {s.live ? <i className="live-dot" aria-hidden /> : null}
                            {s.text} {s.time ? <b>{s.time}</b> : null}
                        </>
                    ) : failed ? (
                        'Unavailable right now'
                    ) : (
                        'Loading'
                    )}
                </p>
            </div>

            {board ? (
                <ol aria-label={`Top ${SHOWN} spots`}>
                    {board.positions.slice(0, SHOWN).map((p) => (
                        <Slot key={p.position} p={p} />
                    ))}
                </ol>
            ) : (
                <ol aria-hidden>
                    {Array.from({ length: SHOWN }, (_, i) => (
                        <li key={i} className={'board-slot ghost rank-' + (i + 1)}>
                            <b>#{i + 1}</b>
                            <span className="who open">
                                <span className="dp" />
                                <span className="id">
                                    <span>{failed ? 'Unavailable' : 'Loading'}</span>
                                </span>
                            </span>
                            <span className="price">-</span>
                        </li>
                    ))}
                </ol>
            )}

            <div className="board-cta">
                {user ? (
                    <Link className="action compact" href="/leaderboard">
                        Place a bid <ArrowRight />
                    </Link>
                ) : (
                    <button type="button" className="action compact" disabled={loading} onClick={() => setSignIn(true)}>
                        Sign in to bid
                    </button>
                )}
                <Link className="more" href="/leaderboard">
                    See all 20 spots <ArrowRight size={14} />
                </Link>
            </div>

            <SignInDialog open={signIn} onClose={() => setSignIn(false)} reason="Sign in to bid for a Spotlight spot." />
        </section>
    );
}
