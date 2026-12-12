'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ArrowRight, DownloadSimple, Receipt, WarningCircle } from '@phosphor-icons/react';
import type { User } from 'firebase/auth';
import { useAuth } from '@/components/auth/AuthProvider';
import { SignInDialog } from '@/components/auth/SignInDialog';
import { downloadPurchase } from '@/lib/client/checkout';
import { paletteById, TEMPLATES } from '@/lib/cards/catalog';

interface Summary {
    kind: 'battle' | 'recap';
    id: string;
    status: 'CREATED' | 'PAID';
    amount: number;
    paidVia: string;
    createdAt: string;
    downloads: number;
    card: { usernames: string[]; platform: string; year: number; template: string; palette: string; format: 'card' | 'story' };
}

type State =
    { status: 'loading' } | { status: 'ready'; items: Summary[]; credits: number } | { status: 'error'; message: string };

// Clean thumbnail of a paid card, fetched with the user's token
function Thumb({ user, item }: { user: User; item: Summary }) {
    const [src, setSrc] = useState<string | null>(null);
    useEffect(() => {
        if (item.status !== 'PAID') return;
        let url: string | null = null;
        let cancelled = false;
        user.getIdToken()
            .then((t) => fetch(`/api/purchases/${item.id}/download?size=thumb`, { headers: { Authorization: `Bearer ${t}` } }))
            .then((r) => (r.ok ? r.blob() : null))
            .then((b) => {
                if (!b || cancelled) return;
                url = URL.createObjectURL(b);
                setSrc(url);
            })
            .catch(() => {});
        return () => {
            cancelled = true;
            if (url) URL.revokeObjectURL(url);
        };
    }, [user, item.id, item.status]);

    const p = paletteById(item.card.palette);
    return (
        <div
            className={`relative overflow-hidden rounded-[var(--radius-tile)] ring-1 ring-white/10 ${item.card.format === 'story' ? 'aspect-[9/16]' : 'aspect-[4/5]'}`}
            style={{ backgroundImage: `linear-gradient(160deg, ${p.bg[0]}, ${p.bg[1]})` }}
        >
            {src ? (
                // eslint-disable-next-line @next/next/no-img-element -- authenticated blob URL
                <img src={src} alt="" className="absolute inset-0 size-full object-cover" />
            ) : (
                <div className="absolute inset-0 animate-pulse bg-white/5" />
            )}
        </div>
    );
}

export function PurchasesList() {
    const { user, loading } = useAuth();
    const [state, setState] = useState<State>({ status: 'loading' });
    const [filter, setFilter] = useState('All');
    const [busy, setBusy] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [signIn, setSignIn] = useState(false);

    useEffect(() => {
        if (!user) return;
        let cancelled = false;
        user.getIdToken()
            .then((token) => fetch('/api/purchases', { headers: { Authorization: `Bearer ${token}` } }))
            .then(async (res) => {
                const data = await res.json();
                if (!res.ok) throw new Error(data.error || 'Could not load your cards.');
                if (!cancelled) setState({ status: 'ready', items: data.purchases, credits: data.legacyCredits ?? 0 });
            })
            .catch((err) => !cancelled && setState({ status: 'error', message: (err as Error).message }));
        return () => {
            cancelled = true;
        };
    }, [user]);

    if (loading) return <ListSkeleton />;

    if (!user) {
        return (
            <div className="rounded-[var(--radius-surface)] border border-line bg-ink-900 p-10 text-center">
                <Receipt size={32} className="mx-auto text-fg-subtle" />
                <h2 className="mt-4 text-xl font-semibold tracking-tight">Sign in to see your cards</h2>
                <p className="mx-auto mt-2 max-w-[40ch] text-fg-muted">Every HD card you buy is saved to your account.</p>
                <button
                    type="button"
                    onClick={() => setSignIn(true)}
                    className="mt-6 h-11 rounded-full bg-fg px-6 font-medium text-ink-950 transition hover:bg-white active:scale-[0.98]"
                >
                    Sign in
                </button>
                <SignInDialog open={signIn} onClose={() => setSignIn(false)} />
            </div>
        );
    }

    if (state.status === 'loading') return <ListSkeleton />;
    if (state.status === 'error')
        return (
            <div
                role="alert"
                className="flex items-center gap-3 rounded-[var(--radius-surface)] border border-line bg-ink-900 p-6 text-fg-muted"
            >
                <WarningCircle size={22} className="text-danger" /> {state.message}
            </div>
        );

    const download = async (id: string) => {
        setBusy(id);
        setError(null);
        try {
            await downloadPurchase(user, id);
        } catch (err) {
            setError((err as Error).message);
        } finally {
            setBusy(null);
        }
    };

    return (
        <div>
            {state.credits > 0 ? (
                <p className="mb-8 rounded-[var(--radius-tile)] border border-volt/30 bg-volt/5 px-5 py-4 text-sm text-fg">
                    You have {state.credits} unused credit{state.credits > 1 ? 's' : ''} from the previous version of DevRecap.
                    Your next {state.credits > 1 ? `${state.credits} HD cards are` : 'HD card is'} on us.
                </p>
            ) : null}
            {error ? (
                <p role="alert" className="mb-6 text-sm text-danger">
                    {error}
                </p>
            ) : null}

            {state.items.length === 0 ? (
                <div className="rounded-[var(--radius-surface)] border border-line bg-ink-900 p-10 text-center">
                    <h2 className="text-xl font-semibold tracking-tight">No cards yet</h2>
                    <p className="mx-auto mt-2 max-w-[40ch] text-fg-muted">
                        Design one in the studio. Previews are free, and paid cards show up here.
                    </p>
                    <Link
                        href="/create"
                        className="mt-6 inline-flex h-11 items-center gap-2 rounded-full bg-volt px-6 font-semibold text-volt-ink"
                    >
                        Make a card <ArrowRight size={16} weight="bold" />
                    </Link>
                </div>
            ) : (
                <>
                    <div className="filters">
                        {['All', 'Paid', 'Unpaid'].map((f) => (
                            <button key={f} aria-pressed={filter === f} onClick={() => setFilter(f)}>
                                {f}
                            </button>
                        ))}
                    </div>
                    <ul className="grid grid-cols-2 gap-x-5 gap-y-10 md:grid-cols-3 lg:grid-cols-4">
                        {state.items
                            .filter((i) => filter === 'All' || (filter === 'Paid') === (i.status === 'PAID'))
                            .map((item) => (
                                <li key={item.id}>
                                    <Thumb user={user} item={item} />
                                    <div className="mt-3 flex items-start justify-between gap-3">
                                        <div className="min-w-0">
                                            <p className="truncate font-medium">{item.card.usernames.join(' vs ')}</p>
                                            <p className="text-sm text-fg-muted">
                                                {TEMPLATES.find((t) => t.id === item.card.template)?.name} {item.card.year}
                                            </p>
                                        </div>
                                        {item.status === 'PAID' ? (
                                            <button
                                                type="button"
                                                onClick={() => download(item.id)}
                                                disabled={busy === item.id}
                                                aria-label={`Download ${item.card.usernames.join(' vs ')} card`}
                                                className="grid size-10 shrink-0 place-items-center rounded-full bg-volt text-volt-ink transition hover:bg-[#e0ff6e] active:scale-[0.96] disabled:opacity-60"
                                            >
                                                <DownloadSimple size={18} weight="bold" />
                                            </button>
                                        ) : (
                                            <span className="shrink-0 rounded-full border border-line px-2.5 py-1 text-xs text-fg-subtle">
                                                Unpaid
                                            </span>
                                        )}
                                    </div>
                                    <p className="mt-1 text-xs text-fg-subtle">
                                        {new Date(item.createdAt).toLocaleDateString('en-IN', {
                                            day: 'numeric',
                                            month: 'short',
                                            year: 'numeric',
                                        })}
                                    </p>
                                    {item.status === 'PAID' ? (
                                        <div className="mt-2">
                                            <small className="text-fg-muted">
                                                {item.downloads} downloads · {item.card.format}
                                            </small>
                                            {item.kind === 'recap' ? (
                                                <Link
                                                    href={'/leaderboard?card=' + item.id}
                                                    className="text-sm text-volt block mt-2"
                                                >
                                                    Feature in Spotlight →
                                                </Link>
                                            ) : null}
                                        </div>
                                    ) : null}
                                </li>
                            ))}
                    </ul>
                    {!state.items.some((i) => filter === 'All' || (filter === 'Paid') === (i.status === 'PAID')) ? (
                        <p className="note">No cards in this filter.</p>
                    ) : null}
                </>
            )}
        </div>
    );
}

function ListSkeleton() {
    return (
        <div className="grid grid-cols-2 gap-5 md:grid-cols-3 lg:grid-cols-4" aria-hidden>
            {[0, 1, 2, 3].map((i) => (
                <div key={i}>
                    <div className="aspect-[4/5] animate-pulse rounded-[var(--radius-tile)] bg-ink-850" />
                    <div className="mt-3 h-4 w-2/3 animate-pulse rounded-full bg-ink-850" />
                </div>
            ))}
        </div>
    );
}
