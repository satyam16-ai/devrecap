'use client';
import Link from 'next/link';
import { useState, useEffect, useCallback, useRef } from 'react';
import { Crown, ArrowRight, Trophy, Medal, X, Clock, Flag } from '@phosphor-icons/react';
import type { User } from 'firebase/auth';
import { useAuth } from '@/components/auth/AuthProvider';
import { SignInDialog } from '@/components/auth/SignInDialog';
import { CardImage } from '@/components/cards/CardImage';
import { money, type Account, type Board, type Card, type Position } from '@/lib/spotlight/types';
import { spotlightCheckout } from '@/lib/client/checkout';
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
function countdown(ms: number) {
    return [3600, 60, 1]
        .map((v, i) => String(Math.floor(Math.max(ms, 0) / 1000 / v) % (i === 0 ? 100 : 60)).padStart(2, '0'))
        .join(':');
}
function showTime(n: number, zone?: string) {
    return new Date(n).toLocaleString('en-IN', {
        day: 'numeric',
        month: 'short',
        hour: 'numeric',
        minute: '2-digit',
        timeZone: zone,
        timeZoneName: 'short',
    });
}
function Featured({ card }: { card: Card }) {
    return (
        <Link className="featured" href={'/u/' + card.platform + '/' + encodeURIComponent(card.handle)}>
            <CardImage
                format={card.format === 'card' ? 'card' : 'story'}
                src={'/api/spotlight?view=card&id=' + card.id}
                alt={'Featured card for ' + card.handle}
            />
            <strong>@{card.handle}</strong>
            <small>
                {card.platform} · {card.year} · {card.total} {card.label} · {card.streak}d streak
            </small>
        </Link>
    );
}
export function Spotlight({ home = false, mine = false }: { home?: boolean; mine?: boolean }) {
    const { user, loading } = useAuth();
    return <SpotlightView key={user?.uid || 'guest'} user={user} loading={loading} home={home} mine={mine} />;
}
function SpotlightView({ user, loading, home, mine }: { user: User | null; loading: boolean; home: boolean; mine: boolean }) {
    const serverDelta = useRef(0);
    const [board, setBoard] = useState<Board>();
    const [me, setMe] = useState<Account>();
    const [clock, setClock] = useState(0);
    const [auth, setAuth] = useState(false);
    const [selected, select] = useState(0);
    const [amount, price] = useState('');
    const [card, choose] = useState('');
    const [busy, work] = useState(false);
    const [error, fail] = useState('');
    const [message, say] = useState('');
    const [report, setReport] = useState('');
    const dialog = useRef<HTMLDialogElement>(null);
    const load = useCallback(async () => {
        const b = await request<Board>();
        serverDelta.current = b.now - Date.now();
        setBoard(b);
        setClock(b.now);
        if (user && !home) setMe(await request<Account>('account', user));
    }, [user, home]);
    useEffect(() => {
        let stop = false;
        const tick = () => {
            if (!stop && !document.hidden) load().catch((e) => fail(e.message));
        };
        tick();
        const poll = setInterval(tick, home ? 90000 : 20000);
        document.addEventListener('visibilitychange', tick);
        const timer = setInterval(() => setClock(Date.now() + serverDelta.current), 1000);
        return () => {
            document.removeEventListener('visibilitychange', tick);
            stop = true;
            clearInterval(poll);
            clearInterval(timer);
        };
    }, [load, home]);
    const pos = board?.positions.find((p) => p.position === selected);
    function open(p: Position) {
        if (!user) {
            setAuth(true);
            return;
        }
        fail('');
        say('');
        select(p.position);
        price(String(p.minimum / 100));
        choose(
            me?.cards.find((c) => c.id === new URLSearchParams(window.location.search).get('card'))?.id || me?.cards[0]?.id || '',
        );
        dialog.current?.showModal();
    }
    async function run(job: () => Promise<unknown>, text: string) {
        work(true);
        fail('');
        say('');
        try {
            await job();
            dialog.current?.close();
            say(text);
            await load();
        } catch (e) {
            fail((e as Error).message);
        } finally {
            work(false);
        }
    }
    if (!board)
        return (
            <section className="wrap spot" aria-live="polite">
                {error ? (
                    <>
                        <h2>Spotlight</h2>
                        <p>{error}</p>
                        <button className="quiet" onClick={() => load().catch((e) => fail(e.message))}>
                            Retry
                        </button>
                    </>
                ) : (
                    'Loading Spotlight…'
                )}
            </section>
        );
    const own = me?.items.find((b) => b.start === board.start);
    const enabled = board.mode !== 'off' && !board.paused && clock >= board.open && clock < board.close;
    const status =
        board.mode === 'off'
            ? 'Bidding is currently disabled'
            : board.paused
              ? 'Bidding paused'
              : clock < board.open
                ? 'Opens in ' + countdown(board.open - clock)
                : clock >= board.close
                  ? 'Bidding closed · settlement in progress'
                  : 'Closes in ' + countdown(board.close - clock);
    function listing(p: Position) {
        const podium = p.position <= 3;
        const detail = (
            <>
                {p.card ? (
                    <>
                        <Featured card={p.card} />
                        {!home ? (
                            <button
                                className="tool"
                                onClick={() => {
                                    if (!user) return setAuth(true);
                                    setReport(p.card!.id);
                                    select(0);
                                    dialog.current?.showModal();
                                }}
                            >
                                <Flag /> Report
                            </button>
                        ) : null}
                    </>
                ) : (
                    <div className="empty-slot">
                        {podium ? <Crown weight="duotone" /> : <Medal weight="duotone" />}
                        <span>Unoccupied</span>
                    </div>
                )}
            </>
        );
        return (
            <article key={p.position} className={'place place-' + p.position}>
                <b>#{String(p.position).padStart(2, '0')}</b>
                {p.position >= 11 ? (
                    <details>
                        <summary>{p.card ? '@' + p.card.handle : 'Unoccupied'} · Details</summary>
                        {detail}
                    </details>
                ) : (
                    detail
                )}
                <div className="quote">
                    <small>{p.highest ? 'Top bid ' + money(p.highest) : 'No bids yet'}</small>
                    <strong>
                        {p.highest ? 'Next ' : 'Starts at '}
                        {money(p.minimum)}
                    </strong>
                </div>
                {home ? null : (
                    <button
                        className="quiet compact"
                        disabled={
                            !enabled || (!!user && !me) || (!!own && (own.position !== p.position || own.state === 'Leading'))
                        }
                        onClick={() => open(p)}
                    >
                        {own?.position === p.position && own.state === 'Leading' ? 'Leading' : 'Bid for #' + p.position}
                    </button>
                )}
            </article>
        );
    }
    return (
        <section className="wrap spot">
            <span className="eyebrow">
                <Trophy size={17} />
                Paid placements · {board.mode === 'test' ? 'Sandbox' : '24 hours'}
            </span>
            <div className="between">
                {home ? <h2>DevRecap Spotlight</h2> : <h1 className="title">{mine ? 'My bids' : 'DevRecap Spotlight'}</h1>}
                <Link href={home || mine ? '/leaderboard' : '/my-bids'} className="quiet">
                    {home || mine ? 'View leaderboard' : 'My bids & alerts'}
                    <ArrowRight />
                </Link>
            </div>
            <p>
                {mine
                    ? 'Track offers and payments. All deadlines are set by the server.'
                    : '20 featured spots, awarded by bid. Positions reflect paid visibility, independent of coding achievements.'}
            </p>
            <div className="auction-time">
                <span>
                    <Clock /> {status}
                </span>
                <small>
                    Closing {showTime(board.close, board.zone)} · Placement {showTime(board.start, board.zone)} –{' '}
                    {showTime(board.end, board.zone)}
                </small>
            </div>
            {!mine && own ? (
                <p>
                    Your position for this round is #{own.position} · {own.state}
                </p>
            ) : null}
            {error ? (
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
                                <h3>Bid and payment history</h3>
                                {me.admin ? (
                                    <Link className="quiet" href="/admin">
                                        Administration
                                    </Link>
                                ) : null}
                            </div>
                            {!me.items.length ? <p>Your bids will appear here. Start with a card from your library.</p> : null}
                            {me.items.map((item) => (
                                <div className="ledger" key={item.id}>
                                    <strong>
                                        #{item.position} · @{item.handle} · {money(item.amount)}
                                    </strong>
                                    <span>{item.state}</span>
                                    <small>
                                        {showTime(item.at)}
                                        {item.payment
                                            ? ' · ' +
                                              item.payment.status +
                                              ' ' +
                                              (item.payment.capture || item.payment.order || '')
                                            : ''}
                                    </small>
                                    {item.state === 'Awaiting payment' && item.until ? (
                                        <button
                                            className="action compact"
                                            disabled={busy || clock >= item.until}
                                            onClick={() => run(() => spotlightCheckout(user, item.id), 'Payment confirmed.')}
                                        >
                                            Pay {money(item.amount)} · {countdown(item.until - clock)}
                                        </button>
                                    ) : item.state === 'Outbid' && item.start === board.start && enabled ? (
                                        <button className="quiet" onClick={() => open(board.positions[item.position - 1])}>
                                            Raise bid
                                        </button>
                                    ) : item.state === 'Featured' ? (
                                        <span>{countdown(item.end - clock)} remaining</span>
                                    ) : item.state === 'Won' ? (
                                        <small>Starts {showTime(item.start)}</small>
                                    ) : null}
                                </div>
                            ))}
                            <h3>Notifications</h3>
                            {me.notices.length ? (
                                me.notices.map((n, i) => (
                                    <div className="ledger" key={i}>
                                        <span>{n.text}</span>
                                        <small>{showTime(n.at)}</small>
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
                    <div className="podium">{[1, 0, 2].map((i) => listing(board.positions[i]))}</div>
                    {!home ? (
                        <>
                            <div className="placements">{board.positions.slice(3, 10).map(listing)}</div>
                            <div className="ranks">{board.positions.slice(10).map(listing)}</div>
                            <h2>Spotlight Hall of Fame</h2>
                            {board.history.length ? (
                                <div className="placements">
                                    {board.history.map((c) => (
                                        <div key={c.id}>
                                            #{c.position} · {showTime(c.from)}
                                            <Featured card={c} />
                                            <button
                                                className="tool"
                                                onClick={() => {
                                                    if (!user) return setAuth(true);
                                                    setReport(c.id);
                                                    select(0);
                                                    dialog.current?.showModal();
                                                }}
                                            >
                                                Report
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <p>Past featured cards will appear after their 24 hours in Spotlight.</p>
                            )}
                            <h3>How bidding works</h3>
                            <p>
                                Choose one position for the daily round and a paid solo card you have permission to feature. You
                                can raise your bid after someone outbids you. Placing a bid costs nothing. Check My bids after
                                closing. If the highest bidder misses their payment window, the next eligible bidder gets an offer
                                while time remains.{' '}
                                <Link className="underline" href="/terms">
                                    Terms
                                </Link>
                            </p>
                        </>
                    ) : null}
                </>
            )}
            <SignInDialog open={auth} onClose={() => setAuth(false)} reason="Sign in to manage your Spotlight bids." />
            <dialog
                ref={dialog}
                className="sheet"
                onClose={() => {
                    select(0);
                    setReport('');
                }}
                aria-label="Spotlight"
            >
                <button className="circle float-right" aria-label="Close" onClick={() => dialog.current?.close()}>
                    <X />
                </button>
                {pos ? (
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            run(
                                () =>
                                    request('', user, {
                                        action: 'bid',
                                        round: board.mode + '-' + board.start,
                                        card,
                                        position: selected,
                                        amount: Math.round(Number(amount) * 100),
                                        consent: true,
                                    }),
                                'Bid accepted. Track updates in My bids.',
                            );
                        }}
                    >
                        <h2>Spotlight #{selected}</h2>
                        <p>
                            {status}
                            <br />
                            {showTime(board.start, board.zone)} – {showTime(board.end, board.zone)}
                            <br />
                            Highest {money(pos.highest)} · Minimum {money(pos.minimum)}
                        </p>
                        {me?.cards.length ? (
                            <>
                                <label>
                                    Your paid recap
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
                                        min={pos.minimum / 100}
                                        max={100000}
                                        step=".01"
                                        value={amount}
                                        onChange={(e) => price(e.target.value)}
                                    />
                                </label>
                                <div className="actions">
                                    {[1, 2, 5].map((i) => (
                                        <button
                                            className="tool"
                                            type="button"
                                            key={i}
                                            onClick={() =>
                                                price(String((Math.max(Number(amount) * 100, pos.minimum) + pos.step * i) / 100))
                                            }
                                        >
                                            +{money(pos.step * i)}
                                        </button>
                                    ))}
                                </div>
                                <p>
                                    <input
                                        aria-label="I have permission to feature this card"
                                        key={card}
                                        required
                                        type="checkbox"
                                        style={{ width: 18 }}
                                    />{' '}
                                    I own this profile or have permission to feature its data, photo and card publicly in
                                    Spotlight and its history.
                                </p>
                                <p>
                                    No charge now. Only the offered bidder pays. You can raise your bid on this position if
                                    outbid. Check My bids at closing for your checkout deadline.
                                </p>
                                <button className="action" disabled={busy || !enabled}>
                                    Confirm {money(Number(amount) * 100)} bid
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
                {error ? (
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
