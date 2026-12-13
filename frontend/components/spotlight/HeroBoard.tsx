'use client';
import Link from 'next/link';
import { useState, type CSSProperties } from 'react';
import { ArrowRight, Gift, Trophy } from '@phosphor-icons/react';
import { platformName } from '@/components/brand/PlatformLogo';
import { Face } from '@/components/spotlight/Face';
import { HowItWorks } from '@/components/spotlight/HowItWorks';
import { AlertsButton } from '@/components/spotlight/Alerts';
import { ProfileDialog, type Person } from '@/components/spotlight/Profile';
import { useBoard } from '@/components/spotlight/useBoard';
import { useAuth } from '@/components/auth/AuthProvider';
import { SignInDialog } from '@/components/auth/SignInDialog';
import { countdown, pitch } from '@/lib/spotlight/format';
import { defaults, MIN, money, type Board, type Spot } from '@/lib/spotlight/types';

// Spotlight in the landing hero: who is featured right now, and who leads the bidding for the next round.
// The full board, bidding and history live on /leaderboard.

type View = 'live' | 'next';

function status(b: Board, now: number): { live: boolean; text: string; time?: string } {
    if (b.mode === 'off') return { live: false, text: 'Spotlight is closed right now' };
    if (b.paused) return { live: false, text: 'Bidding is paused' };
    return {
        live: true,
        text: 'New winners in',
        time: countdown(b.bidding.close - now),
    };
}

const personStatus = (s: Spot) =>
    s.state === 'paid' ? 'Featured now' : s.state === 'paying' ? 'Won, paying now' : 'Bidding ' + money(s.amount);

function Row({
    rank,
    s,
    view,
    minimum,
    onOpen,
}: {
    rank: number;
    s?: Spot;
    view: View;
    minimum: number;
    onOpen: (p: Person) => void;
}) {
    // Only a winner still paying needs a tag: the photo badge already shows the platform
    const tag = s?.state === 'paying' ? 'Paying' : '';
    return (
        <li className={'board-slot rank-' + rank} style={{ '--i': rank } as CSSProperties}>
            <b>#{rank}</b>
            {s ? (
                <button
                    type="button"
                    className="who"
                    aria-haspopup="dialog"
                    title={'See how to reach @' + s.handle}
                    onClick={() => onOpen({ ...s, status: personStatus(s) })}
                >
                    <Face key={s.ref} who={s} />
                    <span className="id">
                        <span className="lux">{s.name || '@' + s.handle}</span>
                        <small>
                            {s.name ? '@' + s.handle : platformName(s.platform)}
                            {tag ? <em> · {tag}</em> : null}
                        </small>
                    </span>
                </button>
            ) : (
                <span className="who open">
                    <span className="dp" aria-hidden />
                    <span className="id">
                        <span>Open spot</span>
                    </span>
                </span>
            )}
            <span className="price">
                {s ? (view === 'live' ? 'Won with' : 'Bid') : view === 'live' ? 'No winner' : 'Bids from'}
                <strong key={s ? s.ref + s.amount : 'open'}>
                    {s ? money(s.amount) : view === 'live' ? '-' : money(minimum)}
                </strong>
            </span>
        </li>
    );
}

export function HeroBoard() {
    const { user, loading } = useAuth();
    const { board, failed, now } = useBoard(20000);
    const [picked, pick] = useState<View | null>(null);
    const [signIn, setSignIn] = useState(false);
    const [person, setPerson] = useState<Person | null>(null);

    const featured = board?.live?.top ?? [];
    // Show who is featured when there is someone, otherwise the bidding
    const view: View = picked ?? (featured.length ? 'live' : 'next');
    const rows = view === 'live' ? featured : (board?.bidding.top ?? []);
    const spots = board?.spots ?? 10;
    const s = board ? status(board, now) : null;

    return (
        <>
            {/* Sits above the board in the hero; follows the round settings once the board loads */}
            <p>
                {pitch(
                    Math.round((board?.period ?? defaults.period * MIN) / MIN),
                    spots,
                    money(board?.minimum ?? defaults.minimum),
                )}
            </p>
            <section id="spotlight" className="board" aria-labelledby="board-title" aria-busy={!board && !failed}>
                {board?.mode === 'test' ? <span className="board-tag">Test mode</span> : null}
                <div className="board-head">
                    <h2 id="board-title">
                        <Trophy weight="fill" size={18} aria-hidden /> Spotlight
                    </h2>
                    <div className="board-tabs" role="group" aria-label="Choose a round">
                        <button type="button" aria-pressed={view === 'live'} onClick={() => pick('live')}>
                            Featured now
                        </button>
                        <button type="button" aria-pressed={view === 'next'} onClick={() => pick('next')}>
                            Next round
                            {board?.bidding.bidders ? <small>{board.bidding.bidders}</small> : null}
                        </button>
                    </div>
                    <p className="board-status" aria-live="off">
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
                {board?.prize ? (
                    <p className="board-prize">
                        <Gift size={15} weight="fill" aria-hidden />
                        <span>
                            #1 with {money(board.prize.minimum)} or more wins <b>{board.prize.title}</b>
                        </span>
                    </p>
                ) : null}

                {board ? (
                    <ol aria-label={view === 'live' ? 'Featured now' : 'Leading bids for the next round'}>
                        {Array.from({ length: spots }, (_, i) => (
                            <Row key={i} rank={i + 1} s={rows[i]} view={view} minimum={board.minimum} onOpen={setPerson} />
                        ))}
                    </ol>
                ) : (
                    <ol aria-hidden>
                        {Array.from({ length: spots }, (_, i) => (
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
                        <Link className="action compact" href="/leaderboard?bid=1">
                            Place a bid <ArrowRight />
                        </Link>
                    ) : (
                        <button type="button" className="action compact" disabled={loading} onClick={() => setSignIn(true)}>
                            Sign in to bid
                        </button>
                    )}
                    <span className="board-links">
                        <HowItWorks board={board} auto />
                        <AlertsButton push={board?.push} />
                        <Link className="more" href="/leaderboard">
                            Full board <ArrowRight size={14} />
                        </Link>
                    </span>
                </div>

                <ProfileDialog person={person} onClose={() => setPerson(null)} />
                <SignInDialog open={signIn} onClose={() => setSignIn(false)} reason="Sign in to bid for a Spotlight spot." />
            </section>
        </>
    );
}
