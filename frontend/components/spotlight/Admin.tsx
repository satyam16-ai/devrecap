'use client';
import { useEffect, useState, useCallback } from 'react';
import { useAuth } from '@/components/auth/AuthProvider';
import { request } from './Spotlight';
import { money, type Settings, type Round, type Payment, type Audit } from '@/lib/spotlight/types';

type Overview = {
    settings: Settings;
    current: Round;
    rounds: Round[];
    orders: Payment[];
    reports: { _id: string; ref: string; reason: string; resolved: boolean }[];
    purchases: { _id: string; amount: number; status: string; userId: string; createdAt: string }[];
    revenue: number[];
    settingsLog: Audit[];
};
export function Admin() {
    const { user } = useAuth();
    return <Dashboard key={user?.uid || 'guest'} />;
}
function Dashboard() {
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
        <section className="wrap spot">
            <span className="eyebrow">Administration</span>
            <h1 className="title">Spotlight operations</h1>
            <p role="status">{!user && !loading ? 'Sign in with an administrator account.' : status}</p>
            {data && user ? (
                <>
                    <div className="between mt-5">
                        <p>Round closes {new Date(data.current.close).toLocaleString()}</p>
                        <button className="quiet" onClick={() => refresh().catch((e) => say(e.message))}>
                            Refresh
                        </button>
                    </div>
                    <div className="operations">
                        {[
                            ['Card receipts', money(data.revenue[0])],
                            ['Live placements', money(data.revenue[1])],
                            ['Bids this round', data.current.bids.length],
                            ['Open reports', data.reports.filter((x) => !x.resolved).length],
                        ].map(([k, v]) => (
                            <div key={k}>
                                <small>{k}</small>
                                <b>{v}</b>
                            </div>
                        ))}
                    </div>
                    <details>
                        <summary>Upcoming auctions and controls</summary>
                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                const f = new FormData(e.currentTarget);
                                const n = (k: string) => Number(f.get(k));
                                save({
                                    action: 'settings',
                                    settings: {
                                        opening: data.settings.opening.map((_, i) => n('o' + i)),
                                        steps: data.settings.steps.map((_, i) => n('s' + i)),
                                        lead: n('lead'),
                                        duration: n('duration'),
                                        window: n('window'),
                                        paused: f.has('paused'),
                                    },
                                });
                            }}
                        >
                            <p>Pausing affects new bids immediately. Prices and timings apply to the next uncreated cycle.</p>
                            <label>
                                <input name="paused" type="checkbox" defaultChecked={data.settings.paused} /> Pause bidding
                            </label>
                            {(['lead', 'duration', 'window'] as const).map((k, i) => (
                                <label key={k} className="field">
                                    {['Settlement lead in minutes', 'Bidding duration in hours', 'Checkout window in minutes'][i]}
                                    <input type="number" required name={k} defaultValue={data.settings[k]} />
                                </label>
                            ))}
                            {data.settings.opening.map((o, i) => (
                                <div className="actions" key={i}>
                                    #{i + 1}
                                    <label className="field">
                                        Opening paise
                                        <input type="number" min={100} required name={'o' + i} defaultValue={o} />
                                    </label>
                                    <label className="field">
                                        Increment paise
                                        <input
                                            min={100}
                                            required
                                            type="number"
                                            name={'s' + i}
                                            defaultValue={data.settings.steps[i]}
                                        />
                                    </label>
                                </div>
                            ))}
                            <button className="action">Save settings</button>
                        </form>
                    </details>
                    <h3>Current auction and history</h3>
                    {[data.current, ...data.rounds.filter((r) => r._id !== data.current._id)].map((r) => (
                        <details key={r._id}>
                            <summary>
                                {r.mode} · {new Date(r.start).toLocaleString()} · {r.bids.length} bids
                            </summary>
                            {r.slots.map((s) => {
                                const b =
                                    r.bids.find((x) => x.id === s.award?.bid) ??
                                    r.bids.filter((x) => x.position === s.position).at(-1);
                                return (
                                    <div key={s.position} className="ledger">
                                        #{s.position} {b ? '@' + b.handle + ' · ' + money(b.amount) : 'No bids'}{' '}
                                        {s.award ? (
                                            <button
                                                className="quiet"
                                                onClick={() =>
                                                    save({ action: 'moderate', ref: r._id + '_' + s.position, hidden: !s.hidden })
                                                }
                                            >
                                                {s.hidden ? 'Restore' : 'Hide winner'}
                                            </button>
                                        ) : null}
                                    </div>
                                );
                            })}
                            <Table
                                title="Bid history"
                                heads={['Time', 'Position', 'Profile', 'Amount', 'Offer deadline']}
                                rows={r.bids.map((b) => {
                                    const o = r.slots[b.position - 1].offers.find((x) => x.bid === b.id);
                                    return [when(b.at), b.position, b.handle, money(b.amount), o ? when(o.until) : '—'];
                                })}
                            />
                            <Table
                                title="Moderation history"
                                heads={['Time', 'Operator', 'Change']}
                                rows={r.audit.map((e) => [when(e.at), e.actor, e.action])}
                            />
                        </details>
                    ))}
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
                            p.capture || '—',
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
