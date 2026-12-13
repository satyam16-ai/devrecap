'use client';
import { useEffect, useState, useSyncExternalStore, type FormEvent, type KeyboardEvent, type ReactNode } from 'react';
import type { User } from 'firebase/auth';
import {
    ArrowClockwise,
    ArrowCounterClockwise,
    ArrowSquareOut,
    CheckCircle,
    Clock,
    DownloadSimple,
    LockSimple,
    MagnifyingGlass,
    WarningCircle,
    XCircle,
} from '@phosphor-icons/react';
import { useAuth } from '@/components/auth/AuthProvider';
import { Admin as SpotlightAdmin } from '@/components/spotlight/Admin';
import { Legend, RevenueChart } from './RevenueChart';
import { VisitorsChart } from './VisitorsChart';
import {
    payStatuses,
    providerLabel,
    rupees,
    stamp,
    statusLabel,
    type Money,
    type Overview,
    type Page,
    type PaymentRow,
    type PayStatus,
    type Tally,
    type Traffic,
    type TrafficRange,
    type UserRow,
} from '@/lib/admin/types';

const tabs = [
    { id: 'overview', label: 'Overview' },
    { id: 'visitors', label: 'Visitors' },
    { id: 'payments', label: 'Payments' },
    { id: 'users', label: 'Users' },
    { id: 'spotlight', label: 'Spotlight' },
] as const;
type Tab = (typeof tabs)[number]['id'];
type Status = (typeof payStatuses)[number];

async function get<T>(user: User, params: Record<string, string>): Promise<T> {
    const token = await user.getIdToken();
    const r = await fetch('/api/admin?' + new URLSearchParams(params), {
        cache: 'no-store',
        headers: { Authorization: 'Bearer ' + token },
    });
    const data = await r.json().catch(() => ({}));
    // The 12 hour unlock ran out: show the password form again
    if (data.locked) window.dispatchEvent(new Event('adm-locked'));
    if (!r.ok) throw new Error(data.error || 'Could not load this view.');
    return data as T;
}

async function session(user: User, method: 'GET' | 'POST' | 'DELETE', password?: string) {
    const token = await user.getIdToken();
    const r = await fetch('/api/admin/session', {
        method,
        cache: 'no-store',
        headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
        body: password === undefined ? undefined : JSON.stringify({ password }),
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(data.error || 'Could not check the admin password.');
    return data as { unlocked?: boolean };
}

// The open tab lives in the address (#payments), so a refresh or a shared link keeps it
function useTab(): [Tab, (t: Tab) => void] {
    const hash = useSyncExternalStore(
        (notify) => {
            window.addEventListener('hashchange', notify);
            return () => window.removeEventListener('hashchange', notify);
        },
        () => window.location.hash.slice(1),
        () => '',
    );
    const tab = tabs.find((t) => t.id === hash)?.id ?? 'overview';
    const go = (t: Tab) => {
        history.replaceState(null, '', '#' + t);
        window.dispatchEvent(new HashChangeEvent('hashchange'));
    };
    return [tab, go];
}

function useDebounced<T>(value: T, ms: number) {
    const [v, set] = useState(value);
    useEffect(() => {
        const t = setTimeout(() => set(value), ms);
        return () => clearTimeout(t);
    }, [value, ms]);
    return v;
}

export function AdminPanel() {
    const { user, loading } = useAuth();
    return <AdminView key={user?.uid ?? 'guest'} user={user} loading={loading} />;
}

export function AdminView({ user, loading }: { user: User | null; loading: boolean }) {
    const [tab, go] = useTab();
    const [access, setAccess] = useState<{ state: 'checking' | 'locked' | 'open' | 'denied'; note?: string }>({
        state: 'checking',
    });
    useEffect(() => {
        if (!user) return;
        let on = true;
        session(user, 'GET').then(
            (d) => on && setAccess({ state: d.unlocked ? 'open' : 'locked' }),
            (e: Error) => on && setAccess({ state: 'denied', note: e.message }),
        );
        const relock = () => setAccess({ state: 'locked' });
        window.addEventListener('adm-locked', relock);
        return () => {
            on = false;
            window.removeEventListener('adm-locked', relock);
        };
    }, [user]);
    const [lookup, setLookup] = useState({ q: '', n: 0 });
    // Picking a tab by hand drops any "this customer's payments" filter set from the Users tab
    const open = (t: Tab) => {
        setLookup((l) => (l.q ? { q: '', n: l.n + 1 } : l));
        go(t);
    };

    function arrows(e: KeyboardEvent) {
        const i = tabs.findIndex((t) => t.id === tab);
        const next = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : null;
        if (next === null) return;
        e.preventDefault();
        const t = tabs[(next + tabs.length) % tabs.length].id;
        open(t);
        document.getElementById('tab-' + t)?.focus();
    }

    return (
        <section className="wrap adm">
            <header className="adm-head">
                <div>
                    <h1>Admin</h1>
                    <p>Payments, users and Spotlight for devrecap.site.</p>
                </div>
                {user && access.state === 'open' ? (
                    <button
                        className="quiet compact"
                        onClick={() =>
                            session(user, 'DELETE')
                                .catch(() => {})
                                .then(() => setAccess({ state: 'locked' }))
                        }
                    >
                        <LockSimple size={16} aria-hidden="true" />
                        Lock
                    </button>
                ) : null}
            </header>
            {loading || (user && access.state === 'checking') ? (
                <p className="adm-note">Checking your account.</p>
            ) : !user ? (
                <p className="adm-note">Sign in with an administrator account to open this page.</p>
            ) : access.state === 'denied' ? (
                <p className="adm-note">{access.note}</p>
            ) : access.state === 'locked' ? (
                <Unlock user={user} onOpen={() => setAccess({ state: 'open' })} />
            ) : (
                <>
                    <div className="adm-tabs" role="tablist" aria-label="Admin sections" onKeyDown={arrows}>
                        {tabs.map((t) => (
                            <button
                                key={t.id}
                                id={'tab-' + t.id}
                                role="tab"
                                aria-selected={tab === t.id}
                                aria-controls={'panel-' + t.id}
                                tabIndex={tab === t.id ? 0 : -1}
                                onClick={() => open(t.id)}
                            >
                                {t.label}
                            </button>
                        ))}
                    </div>
                    <div className="adm-panel" role="tabpanel" id={'panel-' + tab} aria-labelledby={'tab-' + tab}>
                        {tab === 'overview' ? <OverviewPanel user={user} go={open} /> : null}
                        {tab === 'visitors' ? <VisitorsPanel user={user} /> : null}
                        {tab === 'payments' ? <PaymentsPanel key={lookup.n} user={user} initial={lookup.q} /> : null}
                        {tab === 'users' ? (
                            <UsersPanel
                                user={user}
                                showPayments={(q) => {
                                    setLookup((l) => ({ q, n: l.n + 1 }));
                                    go('payments');
                                }}
                            />
                        ) : null}
                        {tab === 'spotlight' ? <SpotlightAdmin embedded /> : null}
                    </div>
                </>
            )}
        </section>
    );
}

function Unlock({ user, onOpen }: { user: User; onOpen: () => void }) {
    const [password, setPassword] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    async function submit(e: FormEvent) {
        e.preventDefault();
        setBusy(true);
        setError('');
        try {
            await session(user, 'POST', password);
            setPassword('');
            onOpen();
        } catch (err) {
            setError((err as Error).message);
        } finally {
            setBusy(false);
        }
    }
    return (
        <form className="adm-unlock" onSubmit={submit}>
            <h2>Enter the admin password</h2>
            <label className="adm-field">
                Admin password
                <input
                    type="password"
                    name="password"
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                />
            </label>
            {error ? (
                <p className="adm-error" role="alert">
                    {error}
                </p>
            ) : null}
            <button className="action compact" disabled={busy || !password}>
                {busy ? 'Checking' : 'Unlock'}
            </button>
            <p className="adm-hint">This browser stays unlocked for 12 hours, or until you press Lock.</p>
        </form>
    );
}

const count = (n: number) => n.toLocaleString('en-IN');
const plural = (n: number, one: string, many = one + 's') => count(n) + ' ' + (n === 1 ? one : many);
const net = (m: Money) => m.gross - m.refunded;
const paymentsLine = (m: Money) =>
    plural(m.count, 'payment') + (m.refunded ? ', ' + rupees(m.refunded) + ' refunded' : '');

function OverviewPanel({ user, go }: { user: User; go: (t: Tab) => void }) {
    const [data, setData] = useState<Overview>();
    const [error, setError] = useState('');
    const [version, setVersion] = useState(0);
    const [busy, setBusy] = useState(true);
    useEffect(() => {
        let on = true;
        get<Overview>(user, { view: 'overview' })
            .then(
                (d) => on && (setData(d), setError('')),
                (e: Error) => on && setError(e.message),
            )
            .finally(() => on && setBusy(false));
        return () => {
            on = false;
        };
    }, [user, version]);

    if (!data) return error ? <p className="adm-error">{error}</p> : <Skeleton />;
    const { money, users, cards, spotlight } = data;
    return (
        <>
            <div className="adm-bar">
                <p>
                    <span className={'adm-mode' + (data.live ? ' live' : '')}>{data.live ? 'Live payments' : 'Test mode'}</span>
                    Updated {stamp(data.now)}
                    {error ? <span className="adm-error"> {error}</span> : null}
                </p>
                <button
                    className="quiet compact"
                    disabled={busy}
                    onClick={() => {
                        setBusy(true);
                        setVersion((v) => v + 1);
                    }}
                >
                    <ArrowClockwise size={16} aria-hidden="true" />
                    {busy ? 'Refreshing' : 'Refresh'}
                </button>
            </div>
            <div className="adm-kpis">
                {(
                    [
                        ['Today', money.today],
                        ['Last 7 days', money.week],
                        ['Last 30 days', money.month],
                        ['All time', money.all],
                    ] as const
                ).map(([label, m], i) => (
                    <div className={'adm-kpi' + (i === 0 ? ' adm-today' : '')} key={label}>
                        <small>{label}</small>
                        <b>{rupees(net(m))}</b>
                        <span>{paymentsLine(m)}</span>
                    </div>
                ))}
            </div>
            <div className="adm-strip">
                <div>
                    <small>Users</small>
                    <b>{users.total.toLocaleString('en-IN')}</b>
                    <span>
                        {users.today} new today, {users.week} active this week
                    </span>
                </div>
                <div>
                    <small>Paying customers</small>
                    <b>{users.paying.toLocaleString('en-IN')}</b>
                    <span>{users.total ? Math.round((users.paying / users.total) * 100) + '% of users' : 'No users yet'}</span>
                </div>
                <div>
                    <small>HD cards sold</small>
                    <b>{cards.sold.toLocaleString('en-IN')}</b>
                    <span>
                        {plural(cards.downloads, 'download')}
                        {cards.pending ? ', ' + cards.pending + ' at checkout now' : ''}
                    </span>
                </div>
                <div>
                    <small>Spotlight round</small>
                    <b>{plural(spotlight.bids, 'bid')}</b>
                    <span>
                        {spotlight.closes ? 'Bidding closes ' + stamp(spotlight.closes) : 'Spotlight is ' + spotlight.mode}
                        {', ' + plural(spotlight.subscribers, 'alert subscriber')}
                    </span>
                </div>
            </div>
            <section className="adm-card">
                <div className="adm-card-head">
                    <h2>Revenue, last 30 days</h2>
                    <Legend />
                </div>
                <RevenueChart days={data.daily} />
            </section>
            <div className="adm-split">
                <section className="adm-card">
                    <div className="adm-card-head">
                        <h2>Latest payments</h2>
                        <button className="adm-link" onClick={() => go('payments')}>
                            All payments
                        </button>
                    </div>
                    {data.latest.length ? (
                        <ul className="adm-feed">
                            {data.latest.map((p) => (
                                <li key={p.type + p.id}>
                                    <div>
                                        <strong>{p.item}</strong>
                                        <small>
                                            {p.name || p.email || 'Unknown account'}, {stamp(p.at)}
                                        </small>
                                    </div>
                                    <div className="adm-feed-end">
                                        <b>{rupees(p.amount)}</b>
                                        <StatusPill status={p.status} />
                                    </div>
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <p className="adm-empty">No payments yet. They show up here as soon as someone pays.</p>
                    )}
                </section>
                <section className="adm-card">
                    <div className="adm-card-head">
                        <h2>Recently active users</h2>
                        <button className="adm-link" onClick={() => go('users')}>
                            All users
                        </button>
                    </div>
                    {data.newest.length ? (
                        <ul className="adm-feed">
                            {data.newest.map((u) => (
                                <li key={u.id}>
                                    <Person u={u} />
                                    <div className="adm-feed-end">
                                        <small>{stamp(u.lastSeen)}</small>
                                        {u.spent ? <b>{rupees(u.spent)}</b> : null}
                                    </div>
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <p className="adm-empty">No sign-ins recorded yet. Accounts appear here the next time someone signs in.</p>
                    )}
                </section>
            </div>
            <section className="adm-card">
                <div className="adm-card-head">
                    <h2>Setup</h2>
                </div>
                <ul className="adm-checks">
                    {data.checks.map((c) => (
                        <li key={c.label}>
                            {c.ok ? (
                                <CheckCircle size={20} weight="fill" className="ok" aria-label="Working" />
                            ) : (
                                <WarningCircle size={20} weight="fill" className="warn" aria-label="Needs attention" />
                            )}
                            <strong>{c.label}</strong>
                            <span>{c.note}</span>
                        </li>
                    ))}
                </ul>
            </section>
        </>
    );
}

const ranges = [
    ['today', 'Today'],
    ['week', '7 days'],
    ['month', '30 days'],
] as const;

function VisitorsPanel({ user }: { user: User }) {
    const [range, setRange] = useState<TrafficRange>('week');
    const [data, setData] = useState<Traffic>();
    const [error, setError] = useState('');
    const [version, setVersion] = useState(0);
    const [busy, setBusy] = useState(true);
    useEffect(() => {
        let on = true;
        get<Traffic>(user, { view: 'traffic', range })
            .then(
                (d) => on && (setData(d), setError('')),
                (e: Error) => on && setError(e.message),
            )
            .finally(() => on && setBusy(false));
        return () => {
            on = false;
        };
    }, [user, range, version]);
    // Keeps "online now" current while this tab is open
    useEffect(() => {
        const t = setInterval(() => setVersion((v) => v + 1), 60_000);
        return () => clearInterval(t);
    }, []);

    if (!data) return error ? <p className="adm-error">{error}</p> : <Skeleton />;
    const chosen = data[data.range];
    return (
        <>
            <div className="adm-bar">
                <p>
                    Updated {stamp(data.now)}
                    {error ? <span className="adm-error"> {error}</span> : null}
                </p>
                <button
                    className="quiet compact"
                    disabled={busy}
                    onClick={() => {
                        setBusy(true);
                        setVersion((v) => v + 1);
                    }}
                >
                    <ArrowClockwise size={16} aria-hidden="true" />
                    {busy ? 'Refreshing' : 'Refresh'}
                </button>
            </div>
            <div className="adm-kpis">
                <div className="adm-kpi adm-today">
                    <small>Online now</small>
                    <b>{count(data.online)}</b>
                    <span>Active in the last 5 minutes</span>
                </div>
                {(
                    [
                        ['Today', data.today],
                        ['Last 7 days', data.week],
                        ['Last 30 days', data.month],
                    ] as const
                ).map(([label, v]) => (
                    <div className="adm-kpi" key={label}>
                        <small>{label}</small>
                        <b>{count(v.visitors)}</b>
                        <span>{plural(v.views, 'page view')}</span>
                    </div>
                ))}
            </div>
            <section className="adm-card">
                <div className="adm-card-head">
                    <h2>Visitors, last 30 days</h2>
                </div>
                <VisitorsChart days={data.daily} />
            </section>
            <div className="adm-range">
                <h2 id="visit-range">Breakdown</h2>
                <div className="adm-seg" role="group" aria-labelledby="visit-range">
                    {ranges.map(([id, label]) => (
                        <button
                            key={id}
                            aria-pressed={range === id}
                            onClick={() => {
                                if (id === range) return;
                                setBusy(true);
                                setRange(id);
                            }}
                        >
                            {label}
                        </button>
                    ))}
                </div>
            </div>
            <div className="adm-split">
                <section className="adm-card">
                    <div className="adm-card-head">
                        <h2>Where visitors come from</h2>
                    </div>
                    <Tallies rows={data.sources} total={chosen.visitors} empty="No visitors in this period yet." />
                </section>
                <section className="adm-card">
                    <div className="adm-card-head">
                        <h2>Top pages</h2>
                    </div>
                    <Tallies rows={data.pages} total={chosen.views} empty="No page views in this period yet." />
                </section>
            </div>
            <section className="adm-card">
                <div className="adm-card-head">
                    <h2>Devices</h2>
                </div>
                <Tallies rows={data.devices} total={chosen.visitors} empty="No visitors in this period yet." />
            </section>
            <p className="adm-hint adm-foot">
                Counted on this server, so ad blockers can&apos;t hide visitors the way they do in Google Analytics. Each person counts once a
                day, and your own visits are skipped while this browser is unlocked. To see exactly which post sent people, share links like
                devrecap.site/?ref=x or ?ref=linkedin.
            </p>
        </>
    );
}

function Tallies({ rows, total, empty }: { rows: Tally[]; total: number; empty: string }) {
    if (!rows.length) return <p className="adm-empty">{empty}</p>;
    const most = rows[0].n || 1;
    return (
        <ul className="adm-tally">
            {rows.map((r) => (
                <li key={r.key}>
                    <span>{r.key}</span>
                    <b>{count(r.n)}</b>
                    <small>{total ? Math.round((r.n / total) * 100) + '%' : ''}</small>
                    <i aria-hidden="true">
                        <em style={{ width: (r.n / most) * 100 + '%' }} />
                    </i>
                </li>
            ))}
        </ul>
    );
}

function Skeleton() {
    return (
        <div aria-busy="true" aria-label="Loading">
            <div className="adm-kpis">
                {[0, 1, 2, 3].map((i) => (
                    <div key={i} className="adm-kpi">
                        <div className="adm-skel" style={{ height: 14, width: '40%' }} />
                        <div className="adm-skel" style={{ height: 32, width: '70%', marginTop: 12 }} />
                    </div>
                ))}
            </div>
            <div className="adm-card">
                <div className="adm-skel" style={{ height: 232 }} />
            </div>
        </div>
    );
}

const statusIcon: Record<PayStatus, ReactNode> = {
    paid: <CheckCircle size={14} weight="fill" aria-hidden="true" />,
    pending: <Clock size={14} weight="bold" aria-hidden="true" />,
    failed: <XCircle size={14} weight="bold" aria-hidden="true" />,
    refunded: <ArrowCounterClockwise size={14} weight="bold" aria-hidden="true" />,
    review: <WarningCircle size={14} weight="fill" aria-hidden="true" />,
};
function StatusPill({ status }: { status: PayStatus }) {
    return (
        <span className={'adm-pill ' + status}>
            {statusIcon[status]}
            {statusLabel[status]}
        </span>
    );
}

function Person({ u }: { u: Pick<UserRow, 'name' | 'email' | 'photo' | 'id'> }) {
    const title = u.name || u.email || u.id;
    return (
        <div className="adm-person">
            {u.photo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img className="adm-avatar" src={u.photo} alt="" width={30} height={30} referrerPolicy="no-referrer" loading="lazy" />
            ) : (
                <span className="adm-avatar" aria-hidden="true">
                    {title.slice(0, 1).toUpperCase()}
                </span>
            )}
            <div>
                <strong>{title}</strong>
                {u.name && u.email ? <small>{u.email}</small> : null}
            </div>
        </div>
    );
}

const methodName = (m?: string) =>
    m === 'upi' ? 'UPI' : m === 'card' ? 'Card' : m === 'netbanking' ? 'Net banking' : m === 'wallet' ? 'Wallet' : m || '';

function PaymentsPanel({ user, initial }: { user: User; initial: string }) {
    const [type, setType] = useState<'all' | 'card' | 'spotlight'>('all');
    const [status, setStatus] = useState<Status>('all');
    const [q, setQ] = useState(initial);
    const query = useDebounced(q.trim(), 300);
    const [version, setVersion] = useState(0);
    const key = JSON.stringify([type, status, query, version]);
    const [page, setPage] = useState<Page<PaymentRow> & { key: string }>();
    const [error, setError] = useState('');
    const [more, setMore] = useState(false);
    const [exporting, setExporting] = useState(false);

    useEffect(() => {
        let on = true;
        get<Page<PaymentRow>>(user, { view: 'payments', type, status, q: query }).then(
            (d) => on && (setPage({ ...d, key }), setError('')),
            (e: Error) => on && (setError(e.message), setPage({ rows: [], next: null, key })),
        );
        return () => {
            on = false;
        };
    }, [user, type, status, query, key]);

    async function loadMore() {
        if (!page?.next) return;
        setMore(true);
        try {
            const d = await get<Page<PaymentRow>>(user, { view: 'payments', type, status, q: query, before: String(page.next) });
            setPage((p) => (p ? { rows: [...p.rows, ...d.rows], next: d.next, key: p.key } : p));
        } catch (e) {
            setError((e as Error).message);
        } finally {
            setMore(false);
        }
    }

    async function exportCsv() {
        setExporting(true);
        try {
            const token = await user.getIdToken();
            const r = await fetch('/api/admin?' + new URLSearchParams({ view: 'payments', type, status, q: query, format: 'csv' }), {
                headers: { Authorization: 'Bearer ' + token },
            });
            if (!r.ok) throw new Error('Could not export. Try again.');
            const url = URL.createObjectURL(await r.blob());
            const a = Object.assign(document.createElement('a'), {
                href: url,
                download: 'devrecap-payments-' + new Date().toISOString().slice(0, 10) + '.csv',
            });
            a.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
        } catch (e) {
            setError((e as Error).message);
        } finally {
            setExporting(false);
        }
    }

    const loading = page?.key !== key;
    return (
        <>
            <div className="adm-filters">
                <div className="adm-field">
                    <span id="pay-type">Type</span>
                    <div className="adm-seg" role="group" aria-labelledby="pay-type">
                        {(
                            [
                                ['all', 'All'],
                                ['card', 'Cards'],
                                ['spotlight', 'Spotlight'],
                            ] as const
                        ).map(([id, label]) => (
                            <button key={id} aria-pressed={type === id} onClick={() => setType(id)}>
                                {label}
                            </button>
                        ))}
                    </div>
                </div>
                <label className="adm-field">
                    Status
                    <select value={status} onChange={(e) => setStatus(e.target.value as Status)}>
                        <option value="all">Any status</option>
                        {payStatuses
                            .filter((s) => s !== 'all')
                            .map((s) => (
                                <option key={s} value={s}>
                                    {statusLabel[s as PayStatus]}
                                </option>
                            ))}
                    </select>
                </label>
                <label className="adm-field adm-search">
                    Search
                    <span>
                        <MagnifyingGlass size={16} aria-hidden="true" />
                        <input
                            type="search"
                            value={q}
                            onChange={(e) => setQ(e.target.value)}
                            placeholder="Email, name, handle, order or payment id"
                            spellCheck={false}
                            autoComplete="off"
                        />
                    </span>
                </label>
                <div className="adm-actions">
                    <button className="quiet compact" onClick={() => setVersion((v) => v + 1)} disabled={loading}>
                        <ArrowClockwise size={16} aria-hidden="true" />
                        Refresh
                    </button>
                    <button className="quiet compact" onClick={exportCsv} disabled={exporting}>
                        <DownloadSimple size={16} aria-hidden="true" />
                        {exporting ? 'Exporting' : 'Export CSV'}
                    </button>
                </div>
            </div>
            {error ? <p className="adm-error" role="alert">{error}</p> : null}
            <div className="adm-table" aria-busy={loading}>
                <table>
                    <thead>
                        <tr>
                            <th>Date</th>
                            <th>Customer</th>
                            <th>Item</th>
                            <th className="num">Amount</th>
                            <th>Status</th>
                            <th>Razorpay</th>
                        </tr>
                    </thead>
                    <tbody className={loading ? 'adm-dim' : undefined}>
                        {page?.rows.map((p) => (
                            <tr key={p.type + p.id}>
                                <td className="adm-nowrap">{stamp(p.at)}</td>
                                <td>
                                    <button className="adm-link" title="Show this customer's payments" onClick={() => setQ(p.user)}>
                                        {p.name || p.email || 'Unknown account'}
                                    </button>
                                    {p.name && p.email ? <small>{p.email}</small> : null}
                                </td>
                                <td>
                                    {p.item}
                                    <small>{p.detail}</small>
                                </td>
                                <td className="num">
                                    {rupees(p.amount)}
                                    {p.refunded > 0 && p.refunded < p.amount ? <small>{rupees(p.refunded)} refunded</small> : null}
                                    {p.downloads ? <small>{plural(p.downloads, 'download')}</small> : null}
                                </td>
                                <td>
                                    <StatusPill status={p.status} />
                                </td>
                                <td>
                                    {p.via === 'legacy-credit' ? (
                                        <small>Old site credit</small>
                                    ) : p.payment ? (
                                        <>
                                            <a
                                                className="adm-link adm-mono"
                                                href={'https://dashboard.razorpay.com/app/payments/' + p.payment}
                                                target="_blank"
                                                rel="noreferrer"
                                            >
                                                {p.payment}
                                                <ArrowSquareOut size={13} aria-label="Opens Razorpay in a new tab" />
                                            </a>
                                            {p.method ? <small>{methodName(p.method)}</small> : null}
                                        </>
                                    ) : (
                                        <small className="adm-mono">{p.order || 'No order yet'}</small>
                                    )}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
                {page && !page.rows.length && !loading ? (
                    <p className="adm-empty">
                        {query || type !== 'all' || status !== 'all' ? 'No payments match these filters.' : 'No payments yet.'}
                    </p>
                ) : null}
                {!page ? <p className="adm-empty">Loading payments</p> : null}
            </div>
            {page?.next ? (
                <div className="adm-more">
                    <button className="quiet compact" onClick={loadMore} disabled={more}>
                        {more ? 'Loading' : 'Load more'}
                    </button>
                </div>
            ) : null}
        </>
    );
}

function UsersPanel({ user, showPayments }: { user: User; showPayments: (q: string) => void }) {
    const [q, setQ] = useState('');
    const [paying, setPaying] = useState(false);
    const query = useDebounced(q.trim(), 300);
    const key = JSON.stringify([query, paying]);
    const [page, setPage] = useState<Page<UserRow> & { key: string }>();
    const [error, setError] = useState('');
    const [more, setMore] = useState(false);

    useEffect(() => {
        let on = true;
        get<Page<UserRow>>(user, { view: 'users', q: query, paying: paying ? '1' : '0' }).then(
            (d) => on && (setPage({ ...d, key }), setError('')),
            (e: Error) => on && (setError(e.message), setPage({ rows: [], next: null, key })),
        );
        return () => {
            on = false;
        };
    }, [user, query, paying, key]);

    async function loadMore() {
        if (!page?.next) return;
        setMore(true);
        try {
            const d = await get<Page<UserRow>>(user, {
                view: 'users',
                q: query,
                paying: paying ? '1' : '0',
                before: String(page.next),
            });
            setPage((p) => (p ? { rows: [...p.rows, ...d.rows], next: d.next, key: p.key } : p));
        } catch (e) {
            setError((e as Error).message);
        } finally {
            setMore(false);
        }
    }

    const loading = page?.key !== key;
    return (
        <>
            <div className="adm-filters">
                <label className="adm-field adm-search">
                    Search
                    <span>
                        <MagnifyingGlass size={16} aria-hidden="true" />
                        <input
                            type="search"
                            value={q}
                            onChange={(e) => setQ(e.target.value)}
                            placeholder="Name, email or user id"
                            spellCheck={false}
                            autoComplete="off"
                        />
                    </span>
                </label>
                <label className="adm-check">
                    <input type="checkbox" checked={paying} onChange={(e) => setPaying(e.target.checked)} />
                    Paying customers only
                </label>
            </div>
            <p className="adm-hint">Everyone who has signed in since the move to the new server, most recently active first.</p>
            {error ? <p className="adm-error" role="alert">{error}</p> : null}
            <div className="adm-table" aria-busy={loading}>
                <table>
                    <thead>
                        <tr>
                            <th>User</th>
                            <th>Signed in with</th>
                            <th>First seen</th>
                            <th>Last seen</th>
                            <th className="num">Visits</th>
                            <th className="num">Cards</th>
                            <th className="num">Bids</th>
                            <th className="num">Spent</th>
                            <th>
                                <span className="sr-only">Actions</span>
                            </th>
                        </tr>
                    </thead>
                    <tbody className={loading ? 'adm-dim' : undefined}>
                        {page?.rows.map((u) => (
                            <tr key={u.id}>
                                <td>
                                    <Person u={u} />
                                </td>
                                <td>{u.providers.map(providerLabel).join(', ') || '-'}</td>
                                <td className="adm-nowrap">{stamp(u.firstSeen)}</td>
                                <td className="adm-nowrap">{stamp(u.lastSeen)}</td>
                                <td className="num">{u.visits}</td>
                                <td className="num">{u.cards}</td>
                                <td className="num">{u.bids}</td>
                                <td className="num">{u.spent ? rupees(u.spent) : '-'}</td>
                                <td>
                                    <button className="adm-link adm-nowrap" onClick={() => showPayments(u.id)}>
                                        Payments
                                    </button>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
                {page && !page.rows.length && !loading ? (
                    <p className="adm-empty">
                        {query || paying ? 'No users match.' : 'No sign-ins recorded yet. Accounts appear here the next time someone signs in.'}
                    </p>
                ) : null}
                {!page ? <p className="adm-empty">Loading users</p> : null}
            </div>
            {page?.next ? (
                <div className="adm-more">
                    <button className="quiet compact" onClick={loadMore} disabled={more}>
                        {more ? 'Loading' : 'Load more'}
                    </button>
                </div>
            ) : null}
        </>
    );
}
