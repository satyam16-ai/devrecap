'use client';
import { useEffect, useState, useCallback } from 'react';
import { useAuth } from '@/components/auth/AuthProvider';
import { request } from './Spotlight';
import { money, type Settings, type Round, type Payment, type Audit } from '@/lib/spotlight/types';

type Prize = {
    round: string;
    start: number;
    prize: string;
    amount: number;
    handle: string;
    platform: string;
    contact: string;
    sent: number;
};

type Overview = {
    settings: Settings;
    current: Round;
    rounds: Round[];
    orders: Payment[];
    reports: { _id: string; ref: string; reason: string; resolved: boolean }[];
    purchases: {
        _id: string;
        amount: number;
        status: string;
        userId: string;
        createdAt: string;
    }[];
    prizes: Prize[];
    revenue: number[];
    settingsLog: Audit[];
};
// embedded: shown as the Spotlight tab of the admin page, without its own page heading
export function Admin({ embedded = false }: { embedded?: boolean }) {
    const { user } = useAuth();
    return <Dashboard key={user?.uid || 'guest'} embedded={embedded} />;
}
function Dashboard({ embedded }: { embedded: boolean }) {
    const { user, loading } = useAuth();
    const [data, set] = useState<Overview>();
    const [status, say] = useState('');
    const refresh = useCallback(async () => {
        if (user) set(await request<Overview>('admin', user));
    }, [user]);
    useEffect(() => {
        if (!user) return;
        let active = true;
        request<Overview>('admin', user)
            .then((d) => {
                if (active) set(d);
            })
            .catch((e) => say(e.message));
        return () => {
            active = false;
        };
    }, [user]);
    async function save(body: object) {
        try {
            await request('', user, body);
            await refresh();
            say('Saved and recorded in the audit log.');
        } catch (e) {
            say((e as Error).message);
        }
    }
    return (
        <section className={embedded ? 'spot' : 'wrap spot'}>
            {embedded ? null : (
                <>
                    <span className="eyebrow">Administration</span>
                    <h1 className="title">Spotlight operations</h1>
                </>
            )}
            <p role="status">{!user && !loading ? 'Sign in with an administrator account.' : status}</p>
            {data && user ? (
                <>
                    <div className="between mt-5">
                        <p>Bidding for the current round closes {when(data.current.close)}</p>
                        <button className="quiet" onClick={() => refresh().catch((e) => say(e.message))}>
                            Refresh
                        </button>
                    </div>
                    <div className="operations">
                        {[
                            ['Card receipts', money(data.revenue[0])],
                            ['Live placements', money(data.revenue[1])],
                            ['Bids this round', data.current.bids.length],
                            ['Prizes to send', data.prizes.filter((p) => !p.sent).length],
                            ['Open reports', data.reports.filter((x) => !x.resolved).length],
                        ].map(([k, v]) => (
                            <div key={k}>
                                <small>{k}</small>
                                <b>{v}</b>
                            </div>
                        ))}
                    </div>
                    <h3>Prizes to deliver</h3>
                    {data.prizes.length ? (
                        data.prizes.map((p) => (
                            <div className="ledger" key={p.round}>
                                <strong>
                                    {p.prize} · @{p.handle} ({p.platform}) · won with {money(p.amount)}
                                </strong>
                                <small>
                                    Round {when(p.start)} ·{' '}
                                    {p.contact ? <a href={'mailto:' + p.contact}>{p.contact}</a> : 'No email on file'}
                                </small>
                                {p.sent ? (
                                    <span>Sent {when(p.sent)}</span>
                                ) : (
                                    <button className="quiet" onClick={() => save({ action: 'prize-sent', round: p.round })}>
                                        Mark sent
                                    </button>
                                )}
                            </div>
                        ))
                    ) : (
                        <p>No prizes won yet.</p>
                    )}
                    <details>
                        <summary>Round settings and prize</summary>
                        <form
                            className="admin-form"
                            onSubmit={(e) => {
                                e.preventDefault();
                                const f = new FormData(e.currentTarget);
                                const n = (k: string) => Number(f.get(k));
                                save({
                                    action: 'settings',
                                    settings: {
                                        period: n('period'),
                                        window: n('window'),
                                        spots: n('spots'),
                                        minimum: Math.round(n('minimum') * 100),
                                        step: Math.round(n('step') * 100),
                                        paused: f.has('paused'),
                                        alertGap: n('alertGap'),
                                        prize: {
                                            title: String(f.get('prizeTitle') || '').trim(),
                                            minimum: Math.round(n('prizeMinimum') * 100),
                                        },
                                    },
                                });
                            }}
                        >
                            <p>Pausing stops new bids right away. Every other change applies from the next round.</p>
                            <label className="check">
                                <input name="paused" type="checkbox" defaultChecked={data.settings.paused} />{' '}
                                <span>Pause bidding</span>
                            </label>
                            <label className="field">
                                Round length in minutes
                                <select name="period" defaultValue={data.settings.period}>
                                    {[5, 10, 15, 20, 30, 60].map((m) => (
                                        <option key={m} value={m}>
                                            {m}
                                        </option>
                                    ))}
                                </select>
                            </label>
                            <label className="field">
                                Minutes a winner has to pay
                                <input
                                    type="number"
                                    required
                                    min={1}
                                    max={30}
                                    name="window"
                                    defaultValue={data.settings.window}
                                />
                            </label>
                            <label className="field">
                                Winners per round
                                <input type="number" required min={1} max={20} name="spots" defaultValue={data.settings.spots} />
                            </label>
                            <label className="field">
                                Lowest bid in rupees
                                <input type="number" required min={1} name="minimum" defaultValue={data.settings.minimum / 100} />
                            </label>
                            <label className="field">
                                Smallest raise in rupees
                                <input type="number" required min={1} name="step" defaultValue={data.settings.step / 100} />
                            </label>
                            <label className="field">
                                Hours between &quot;new round&quot; alerts. They only go out from 9 AM to 10 PM.
                                <input
                                    type="number"
                                    required
                                    min={1}
                                    max={24}
                                    name="alertGap"
                                    defaultValue={data.settings.alertGap}
                                />
                            </label>
                            <label className="field">
                                Prize for #1 (leave empty for none)
                                <input
                                    name="prizeTitle"
                                    maxLength={80}
                                    placeholder="1 month of Claude Pro"
                                    defaultValue={data.settings.prize.title}
                                />
                            </label>
                            <label className="field">
                                Winning bid needed for the prize, in rupees. Set it above what the prize costs you.
                                <input
                                    type="number"
                                    min={0}
                                    name="prizeMinimum"
                                    defaultValue={data.settings.prize.minimum / 100}
                                />
                            </label>
                            <button className="action">Save settings</button>
                        </form>
                    </details>
                    <h3>Rounds</h3>
                    {[data.current, ...data.rounds.filter((r) => r._id !== data.current._id)].map((r) => {
                        const paid = new Map(r.awards.map((a) => [a.bid, a]));
                        return (
                            <details key={r._id}>
                                <summary>
                                    {r.mode} · featured {when(r.start)} · {r.bids.length} bids · {r.awards.length} paid
                                    {r.closed ? ' · settled' : ''}
                                </summary>
                                {r.bids
                                    .filter((b) => paid.has(b.id))
                                    .sort((a, b) => b.amount - a.amount)
                                    .map((b, i) => {
                                        const hidden = r.hidden.includes(b.id);
                                        return (
                                            <div key={b.id} className="ledger">
                                                #{i + 1} @{b.handle} · {money(b.amount)}
                                                <button
                                                    className="quiet"
                                                    onClick={() =>
                                                        save({
                                                            action: 'moderate',
                                                            ref: r._id + '_' + b.id,
                                                            hidden: !hidden,
                                                        })
                                                    }
                                                >
                                                    {hidden ? 'Restore' : 'Hide winner'}
                                                </button>
                                            </div>
                                        );
                                    })}
                                <Table
                                    title="Bid history"
                                    heads={['Time', 'Profile', 'Amount', 'Offer deadline', 'Paid']}
                                    rows={r.bids.map((b) => {
                                        const o = r.offers.find((x) => x.bid === b.id);
                                        return [
                                            when(b.at),
                                            b.handle,
                                            money(b.amount),
                                            o ? when(o.until) : '-',
                                            paid.has(b.id) ? 'Yes' : '-',
                                        ];
                                    })}
                                />
                                <Table
                                    title="Moderation history"
                                    heads={['Time', 'Operator', 'Change']}
                                    rows={r.audit.map((e) => [when(e.at), e.actor, e.action])}
                                />
                            </details>
                        );
                    })}
                    <h3>Moderation</h3>
                    {data.reports.length ? (
                        data.reports.map((x) => (
                            <div className="ledger" key={x._id}>
                                {x.ref} · {x.reason}
                                {x.resolved ? (
                                    'Resolved'
                                ) : (
                                    <>
                                        <button
                                            className="quiet"
                                            onClick={() => save({ action: 'moderate', ref: x.ref, hidden: true })}
                                        >
                                            Hide
                                        </button>
                                        <button className="quiet" onClick={() => save({ action: 'resolve', id: x._id })}>
                                            Resolve report
                                        </button>
                                    </>
                                )}
                            </div>
                        ))
                    ) : (
                        <p>No reports.</p>
                    )}
                    <Table
                        title="Spotlight payments"
                        heads={['Updated', 'Order', 'Account', 'Amount', 'Status', 'Capture']}
                        rows={data.orders.map((p) => [
                            when(p.updated),
                            p.order || 'Preparing',
                            p.user,
                            money(p.amount),
                            p.status,
                            p.capture || '-',
                        ])}
                    />
                    <Table
                        title="Recent card purchases"
                        heads={['Time', 'Card', 'Account', 'Amount', 'Status']}
                        rows={data.purchases.map((p) => [when(p.createdAt), p._id, p.userId, money(p.amount), p.status])}
                    />
                    <Table
                        title="Settings history"
                        heads={['Time', 'Operator', 'Change']}
                        rows={data.settingsLog
                            .slice()
                            .reverse()
                            .map((e) => [when(e.at), e.actor, e.action])}
                    />
                </>
            ) : null}
        </section>
    );
}
const when = (value: string | number) => new Date(value).toLocaleString();
function Table({ title, heads, rows }: { title: string; heads: string[]; rows: (string | number)[][] }) {
    return (
        <details>
            <summary>
                {title} · {rows.length}
            </summary>
            {rows.length ? (
                <div className="records">
                    <table>
                        <thead>
                            <tr>
                                {heads.map((h) => (
                                    <th key={h}>{h}</th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {rows.map((r, i) => (
                                <tr key={i}>
                                    {r.map((v, j) => (
                                        <td key={j}>{v}</td>
                                    ))}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            ) : (
                <p>No records yet.</p>
            )}
        </details>
    );
}
