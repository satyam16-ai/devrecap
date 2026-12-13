'use client';
import Link from 'next/link';
import { useState, useEffect, useCallback, useRef, type CSSProperties } from 'react';
import { ArrowRight, Clock, Crown, Flag, Gift, X } from '@phosphor-icons/react';
import type { User } from 'firebase/auth';
import { useAuth } from '@/components/auth/AuthProvider';
import { SignInDialog } from '@/components/auth/SignInDialog';
import { CardImage } from '@/components/cards/CardImage';
import { platformName } from '@/components/brand/PlatformLogo';
import { money, type Account, type Spot, type Winner } from '@/lib/spotlight/types';
import { countdown, clockTime, dayTime, pitch, span } from '@/lib/spotlight/format';
import { spotlightCheckout } from '@/lib/client/checkout';
import { Face } from '@/components/spotlight/Face';
import { HowItWorks } from '@/components/spotlight/HowItWorks';
import { AlertsButton } from '@/components/spotlight/Alerts';
import { ProfileDialog, type Person } from '@/components/spotlight/Profile';
import { useBoard } from '@/components/spotlight/useBoard';

export async function request<T>(view = '', user?: User | null, body?: object): Promise<T> {
    const token = user ? await user.getIdToken() : null;
    const r = await fetch('/api/spotlight' + (view ? '?view=' + view : ''), {
        cache: 'no-store',
        method: body ? 'POST' : 'GET',
        headers: { ...(token ? { Authorization: 'Bearer ' + token } : {}), 'Content-Type': 'application/json' },
        body: body ? JSON.stringify(body) : undefined,
    });
    const data = await r.json();
    if (!r.ok) throw Error(data.error || 'Unable to load Spotlight.');
    return data;
}

const personStatus = (s: Spot) =>
    s.state === 'paid' ? 'Featured now' : s.state === 'paying' ? 'Won, paying now' : 'Bidding ' + money(s.amount);

// One winner in the featured round: their card once paid, their face while they pay
function Placement({ s, onOpen, onReport }: { s: Spot; onOpen: (p: Person) => void; onReport: (ref: string) => void }) {
    return (
        <article className={'place place-' + s.rank} style={{ '--i': s.rank } as CSSProperties}>
            <b>#{String(s.rank).padStart(2, '0')}</b>
            {s.state === 'paid' ? (
                <Link className="featured" href={'/u/' + s.platform + '/' + encodeURIComponent(s.handle)}>
                    <CardImage
                        format={s.format === 'story' ? 'story' : 'card'}
                        src={'/api/spotlight?view=card&id=' + s.ref}
                        alt={'Featured card for @' + s.handle}
                    />
                </Link>
            ) : null}
            <button
                type="button"
                className={'leader-btn rank-' + s.rank}
                aria-haspopup="dialog"
                onClick={() => onOpen({ ...s, status: personStatus(s) })}
            >
                {s.state === 'paid' ? null : <Face who={s} size={s.rank <= 3 ? 56 : 44} />}
                <span className="lux">{s.name || '@' + s.handle}</span>
                <small>
                    {s.name ? '@' + s.handle + ' · ' : ''}
                    {s.state === 'paid' ? platformName(s.platform) : <em>paying for this spot</em>}
                </small>
            </button>
            <div className="quote">
                <small>Won with</small>
                <strong>{money(s.amount)}</strong>
            </div>
            {s.state === 'paid' ? (
                <button type="button" className="tool" onClick={() => onReport(s.ref)}>
                    <Flag /> Report
                </button>
            ) : null}
        </article>
    );
}

export function Spotlight({ mine = false }: { mine?: boolean }) {
    const { user, loading } = useAuth();
    return <SpotlightView key={user?.uid || 'guest'} user={user} loading={loading} mine={mine} />;
}
function SpotlightView({ user, loading, mine }: { user: User | null; loading: boolean; mine: boolean }) {
    const { board, failed, now, reload } = useBoard(15000);
    const [me, setMe] = useState<Account>();
    const [auth, setAuth] = useState(false);
    const [bidding, setBidding] = useState(false);
    const [amount, price] = useState('');
    const [card, choose] = useState('');
    const [busy, work] = useState(false);
    const [error, fail] = useState('');
    const [message, say] = useState('');
    const [report, setReport] = useState('');
    const [person, setPerson] = useState<Person | null>(null);
    const [showEmail, setShowEmail] = useState(false);
    const [emailMe, setEmailMe] = useState(true);
    const dialog = useRef<HTMLDialogElement>(null);
    const askedToBid = useRef(false);

    const loadMine = useCallback(async () => {
        if (user) setMe(await request<Account>('account', user));
    }, [user]);
    // My bids also changes when a round closes, so reload it with each new round
    const roundId = board?.bidding.id;
    useEffect(() => {
        const tick = () => {
            if (!document.hidden) loadMine().catch((e) => fail(e.message));
        };
        tick();
        const poll = setInterval(tick, 15000);
        return () => clearInterval(poll);
    }, [loadMine, roundId]);

    const round = board?.bidding;
    const own = me?.items.find((i) => i.round === round?.id);
    const floor = board ? (own ? own.amount + board.step : board.minimum) : 0;
    const enabled = !!board && board.mode !== 'off' && !board.paused && !!round && now >= round.open && now < round.close;

    function openBid() {
        if (!user) return setAuth(true);
        if (!board || !round) return;
        fail('');
        say('');
        setReport('');
        const wanted = Math.max(floor, own && own.rank && own.rank <= board.spots ? 0 : round.cutoff);
        price(String(wanted / 100));
        choose(
            me?.cards.find((c) => c.id === new URLSearchParams(window.location.search).get('card'))?.id || me?.cards[0]?.id || '',
        );
        setBidding(true);
        dialog.current?.showModal();
    }
    function openReport(ref: string) {
        if (!user) return setAuth(true);
        fail('');
        setBidding(false);
        setReport(ref);
        dialog.current?.showModal();
    }
    // Arriving from "Place a bid" in the hero opens the bid form straight away
    const ready = !!board && !!me;
    useEffect(() => {
        if (mine || askedToBid.current || !ready || !enabled) return;
        if (new URLSearchParams(window.location.search).get('bid') !== '1') return;
        const t = setTimeout(() => {
            askedToBid.current = true;
            openBid();
        }, 0);
        return () => clearTimeout(t);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [ready, enabled, mine]);

    async function run(job: () => Promise<unknown>, text: string) {
        work(true);
        fail('');
        say('');
        try {
            await job();
            dialog.current?.close();
            say(text);
            await Promise.all([reload(), loadMine()]);
        } catch (e) {
            fail((e as Error).message);
        } finally {
            work(false);
        }
    }

    if (!board || !round)
        return (
            <section className="wrap spot" aria-live="polite">
                {failed ? (
                    <>
                        <h2>Spotlight</h2>
                        <p>Spotlight is unavailable right now.</p>
                        <button className="quiet" onClick={() => reload()}>
                            Retry
                        </button>
                    </>
                ) : (
                    'Loading Spotlight…'
                )}
            </section>
        );

    const live = board.live;
    const featured = live?.top ?? [];
    const status =
        board.mode === 'off'
            ? 'Spotlight is closed right now'
            : board.paused
              ? 'Bidding is paused'
              : 'Bidding closes in ' + countdown(round.close - now);
    const yours = own
        ? own.rank && own.rank <= board.spots
            ? `You are #${own.rank} with ${money(own.amount)}`
            : `You bid ${money(own.amount)}. ${money(round.cutoff)} gets you back into the top ${board.spots}.`
        : '';
    const prize = board.prize ? (
        <p className="spot-prize">
            <Gift size={18} weight="fill" aria-hidden />
            <span>
                #1 with {money(board.prize.minimum)} or more wins <b>{board.prize.title}</b>
            </span>
        </p>
    ) : null;

    return (
        <section className="wrap spot">
            <div className="between">
                <h1 className="title">{mine ? 'My bids' : 'DevRecap Spotlight'}</h1>
                <Link href={mine ? '/leaderboard' : '/my-bids'} className="quiet">
                    {mine ? 'View leaderboard' : 'My bids'}
                    <ArrowRight />
                </Link>
            </div>
            <p className="spot-lead">
                {mine
                    ? 'Pay for spots you win and follow your bids. All deadlines are set by the server.'
                    : pitch(Math.round(board.period / 60000), board.spots, money(board.minimum), 'on DevRecap')}
            </p>
            <div className="spot-tools">
                <HowItWorks board={board} auto={!mine} />
                <AlertsButton push={board.push} />
                {board.mode === 'test' ? <span className="board-tag inline">Test mode</span> : null}
            </div>
            {mine ? null : prize}

            <div className="auction-time">
                <span>
                    <Clock /> {status}
                </span>
                <small>
                    Next round: {board.bidding.bidders} bidding · featured {span(round.start, round.end, board.zone)}
                </small>
                {mine ? null : (
                    <div className="bid-now">
                        {yours ? <small>{yours}</small> : null}
                        <button type="button" className="action compact" disabled={!enabled || (!!user && !me)} onClick={openBid}>
                            {own ? 'Raise your bid' : 'Place a bid'}
                        </button>
                    </div>
                )}
            </div>
            {error && !bidding && !report ? (
                <p role="alert" className="warning">
                    {error}
                </p>
            ) : null}
            {message ? <p role="status">{message}</p> : null}

            {mine ? (
                <>
                    {!user && !loading ? (
                        <button className="action" onClick={() => setAuth(true)}>
                            Sign in to view bids
                        </button>
                    ) : null}
                    {user && me ? (
                        <>
                            <div className="between">
                                <h3>Your bids</h3>
                                {me.admin ? (
                                    <Link className="quiet" href="/admin">
                                        Administration
                                    </Link>
                                ) : null}
                            </div>
                            {!me.items.length ? (
                                <p>
                                    Your bids will appear here.{' '}
                                    <Link className="underline" href="/leaderboard?bid=1">
                                        Place your first bid
                                    </Link>
                                </p>
                            ) : null}
                            {me.items.map((item) => (
                                <div className="ledger" key={item.id}>
                                    <strong>
                                        @{item.handle} · {money(item.amount)}
                                    </strong>
                                    <span className={'state' + (item.state === 'Awaiting payment' ? ' hot' : '')}>
                                        {item.state}
                                        {item.rank && item.round === round.id ? ` · #${item.rank}` : ''}
                                    </span>
                                    <small>
                                        Round featured {span(item.start, item.end, board.zone)}, {dayTime(item.start, board.zone).split(',')[0]}
                                        {item.payment ? ' · Payment ' + item.payment.status : ''}
                                    </small>
                                    {item.state === 'Awaiting payment' && item.until ? (
                                        <button
                                            className="action compact"
                                            disabled={busy || now >= item.until}
                                            onClick={() =>
                                                run(() => spotlightCheckout(user, item.id), 'Payment confirmed. You are featured now.')
                                            }
                                        >
                                            Pay {money(item.amount)} · {countdown(item.until - now)}
                                        </button>
                                    ) : item.round === round.id && enabled ? (
                                        <button className="quiet" onClick={openBid}>
                                            Raise bid
                                        </button>
                                    ) : item.state === 'Featured' ? (
                                        <span>{countdown(item.end - now)} left</span>
                                    ) : null}
                                </div>
                            ))}
                            <h3>Notifications</h3>
                            {me.notices.length ? (
                                me.notices.map((n, i) => (
                                    <div className="ledger" key={i}>
                                        <span>{n.text}</span>
                                        <small>{dayTime(n.at, board.zone)}</small>
                                    </div>
                                ))
                            ) : (
                                <p>No new activity.</p>
                            )}
                        </>
                    ) : null}
                </>
            ) : (
                <>
                    <h2 className="spot-h">
                        Featured now
                        {live ? <small>until {clockTime(live.end, board.zone)}</small> : null}
                    </h2>
                    {featured.length ? (
                        <>
                            <div className="podium">
                                {[1, 0, 2].map((i) =>
                                    featured[i] ? (
                                        <Placement key={featured[i].ref} s={featured[i]} onOpen={setPerson} onReport={openReport} />
                                    ) : (
                                        <article key={'empty' + i} className={'place place-' + (i + 1)}>
                                            <b>#{String(i + 1).padStart(2, '0')}</b>
                                            <div className="empty-slot">
                                                <Crown weight="duotone" />
                                                <span>No winner</span>
                                            </div>
                                        </article>
                                    ),
                                )}
                            </div>
                            {featured.length > 3 ? (
                                <div className="placements">
                                    {featured.slice(3).map((s) => (
                                        <Placement key={s.ref} s={s} onOpen={setPerson} onReport={openReport} />
                                    ))}
                                </div>
                            ) : null}
                        </>
                    ) : (
                        <p className="spot-empty">Nobody is featured this round. Bid now to be featured in the next one.</p>
                    )}

                    <h2 className="spot-h">
                        Next round
                        <small>
                            {board.bidding.bidders} bidding · {money(round.cutoff)} gets you in
                        </small>
                    </h2>
                    {round.top.length ? (
                        <ol className="ranks">
                            {round.top.map((s) => (
                                <li key={s.ref} className={'place place-' + s.rank + (own && s.ref === round.id + '_' + own.id ? ' mine' : '')}>
                                    <b>#{String(s.rank).padStart(2, '0')}</b>
                                    <button
                                        type="button"
                                        className={'leader-btn row rank-' + s.rank}
                                        aria-haspopup="dialog"
                                        onClick={() => setPerson({ ...s, status: personStatus(s) })}
                                    >
                                        <Face who={s} size={36} />
                                        <span className="lux">{s.name || '@' + s.handle}</span>
                                        <small>
                                            {s.name ? '@' + s.handle + ' · ' : ''}
                                            {platformName(s.platform)}
                                        </small>
                                    </button>
                                    <div className="quote">
                                        <strong>{money(s.amount)}</strong>
                                    </div>
                                </li>
                            ))}
                        </ol>
                    ) : (
                        <p className="spot-empty">No bids yet. Bid {money(board.minimum)} to take #1.</p>
                    )}

                    <h2 className="spot-h">Hall of fame</h2>
                    {board.history.length ? (
                        <div className="placements">
                            {board.history.map((w: Winner) => (
                                <div key={w.ref} className="fame">
                                    <Link className="featured" href={'/u/' + w.platform + '/' + encodeURIComponent(w.handle)}>
                                        <CardImage
                                            format={w.format === 'story' ? 'story' : 'card'}
                                            src={'/api/spotlight?view=card&id=' + w.ref}
                                            alt={'Card for @' + w.handle}
                                        />
                                    </Link>
                                    <button
                                        type="button"
                                        className="leader-btn rank-1"
                                        aria-haspopup="dialog"
                                        onClick={() => setPerson({ ...w, status: '#1 at ' + dayTime(w.start, board.zone) })}
                                    >
                                        <span className="lux">{w.name || '@' + w.handle}</span>
                                        <small>
                                            #1 · {dayTime(w.start, board.zone)} · {money(w.amount)}
                                        </small>
                                    </button>
                                    <button type="button" className="tool" onClick={() => openReport(w.ref)}>
                                        <Flag /> Report
                                    </button>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <p className="spot-empty">Each round&apos;s #1 appears here after their time in Spotlight.</p>
                    )}
                    <h3>Rules</h3>
                    <p>
                        Bid with a paid solo card you own or have permission to feature. You can raise your own bid until the round
                        closes. Bidding is free. When the round closes, the {board.spots} highest bids win, and each winner has{' '}
                        {Math.round(board.window / 60000)} minutes to pay their bid. A missed payment passes the spot to the next
                        bidder while time remains. Spot order reflects bids, not coding achievements.{' '}
                        <Link className="underline" href="/terms">
                            Terms
                        </Link>
                    </p>
                </>
            )}
            <SignInDialog open={auth} onClose={() => setAuth(false)} reason="Sign in to bid in Spotlight." />
            <ProfileDialog person={person} onClose={() => setPerson(null)} />
            <dialog
                ref={dialog}
                className="sheet bid-sheet"
                onClose={() => {
                    setBidding(false);
                    setReport('');
                }}
                aria-label={report ? 'Report a placement' : 'Place a bid'}
            >
                <button className="circle float-right" aria-label="Close" onClick={() => dialog.current?.close()}>
                    <X />
                </button>
                {bidding ? (
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            run(
                                () =>
                                    request('', user, {
                                        action: 'bid',
                                        round: round.id,
                                        card,
                                        amount: Math.round(Number(amount) * 100),
                                        consent: true,
                                        showEmail,
                                        emailMe,
                                    }),
                                'Bid placed. We will tell you if you are outbid or win.',
                            );
                        }}
                    >
                        <h2>{own ? 'Raise your bid' : 'Bid for the next round'}</h2>
                        <p className="bid-facts">
                            <span>{status}</span>
                            <span>Featured {span(round.start, round.end, board.zone)}</span>
                            <span>
                                {round.top.length
                                    ? `#1 is at ${money(round.top[0].amount)}. ${money(round.cutoff)} gets you into the top ${board.spots}.`
                                    : `No bids yet. ${money(board.minimum)} takes #1.`}
                            </span>
                        </p>
                        {me?.cards.length ? (
                            <>
                                <label>
                                    Your paid card
                                    <select value={card} onChange={(e) => choose(e.target.value)} required>
                                        {me.cards.map((c) => (
                                            <option key={c.id} value={c.id}>
                                                {c.title}
                                            </option>
                                        ))}
                                    </select>
                                </label>
                                {user && card ? <Thumbnail user={user} key={card} id={card} /> : null}
                                <label>
                                    Your bid in rupees
                                    <input
                                        required
                                        type="number"
                                        inputMode="numeric"
                                        min={floor / 100}
                                        max={100000}
                                        step="1"
                                        value={amount}
                                        onChange={(e) => price(e.target.value)}
                                    />
                                </label>
                                <div className="actions">
                                    {[1000, 5000, 10000].map((add) => (
                                        <button
                                            className="tool"
                                            type="button"
                                            key={add}
                                            onClick={() => price(String((Math.max(Number(amount) * 100 || 0, floor) + add) / 100))}
                                        >
                                            +{money(add)}
                                        </button>
                                    ))}
                                    {round.top[0] && round.top[0].ref.split('_')[1] !== own?.id ? (
                                        <button
                                            className="tool"
                                            type="button"
                                            onClick={() => price(String(Math.max(round.top[0].amount + 100, floor) / 100))}
                                        >
                                            Take #1: {money(Math.max(round.top[0].amount + 100, floor))}
                                        </button>
                                    ) : null}
                                </div>
                                <label className="check">
                                    <input key={card} required type="checkbox" />
                                    <span>
                                        I own this profile or have permission to feature its data, photo and card publicly in
                                        Spotlight and its history.
                                    </span>
                                </label>
                                {user?.email ? (
                                    <>
                                        <label className="check">
                                            <input type="checkbox" checked={emailMe} onChange={(e) => setEmailMe(e.target.checked)} />
                                            <span>Email me at {user.email} if I am outbid or win.</span>
                                        </label>
                                        <label className="check">
                                            <input type="checkbox" checked={showEmail} onChange={(e) => setShowEmail(e.target.checked)} />
                                            <span>Show my email on my spot so people can contact me. Anyone visiting DevRecap will see it.</span>
                                        </label>
                                    </>
                                ) : null}
                                <p className="bid-note">
                                    No charge now. If you finish in the top {board.spots}, you get {Math.round(board.window / 60000)}{' '}
                                    minutes to pay your bid in My bids.
                                </p>
                                <button className="action" disabled={busy || !enabled}>
                                    Bid {money(Math.round(Number(amount) * 100) || 0)}
                                </button>
                            </>
                        ) : (
                            <Link className="action" href="/create">
                                Create a solo card first
                            </Link>
                        )}
                    </form>
                ) : report ? (
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            const reason = new FormData(e.currentTarget).get('reason');
                            run(() => request('', user, { action: 'report', ref: report, reason }), 'Report submitted.');
                        }}
                    >
                        <h2>Report placement</h2>
                        <label>
                            Reason
                            <textarea name="reason" required minLength={4} maxLength={300} />
                        </label>
                        <button disabled={busy} className="action">
                            Submit report
                        </button>
                    </form>
                ) : null}
                {error && (bidding || report) ? (
                    <p role="alert" className="warning">
                        {error}
                    </p>
                ) : null}
            </dialog>
        </section>
    );
}
function Thumbnail({ user, id }: { user: User; id: string }) {
    const [url, set] = useState('');
    useEffect(() => {
        let active = true,
            object = '';
        user.getIdToken()
            .then((t) => fetch('/api/purchases/' + id + '/download?size=thumb', { headers: { Authorization: 'Bearer ' + t } }))
            .then((r) => (r.ok ? r.blob() : null))
            .then((b) => {
                if (b && active) {
                    object = URL.createObjectURL(b);
                    set(object);
                }
            })
            .catch(() => {});
        return () => {
            active = false;
            URL.revokeObjectURL(object);
        };
    }, [user, id]);
    return url ? (
        <div className="mx-auto w-32">
            <CardImage src={url} alt="Selected card" />
        </div>
    ) : (
        <small>Loading selected card…</small>
    );
}
