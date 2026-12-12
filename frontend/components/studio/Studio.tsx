'use client';

import Link from 'next/link';
import Image from 'next/image';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import clsx from 'clsx';
import { ArrowLeft, CaretDown, DownloadSimple, ImageSquare, Trash, WarningCircle } from '@phosphor-icons/react';
import { FONTS, PALETTES, TEMPLATES, CARD_SIZE, type CardConfig } from '@/lib/cards/catalog';
import { useAuth } from '@/components/auth/AuthProvider';
import { SignInDialog } from '@/components/auth/SignInDialog';
import { auth } from '@/lib/firebase';
import { buyCard, CheckoutCancelled, downloadPurchase } from '@/lib/client/checkout';
import { PRICE_LABEL } from '@/lib/pricing';
import { PreviewPane, usePreview } from './PreviewPane';
import { BuyDialog, type BuyState } from './BuyDialog';
import { Section, Segmented, Switch } from './controls';
import { FONT_CLASS } from './fonts';
import type { User } from 'firebase/auth';

interface Meta {
    username: string;
    name: string;
    avatarUrl: string;
    availableYears: number[];
    breakdownTitle: string;
}

type MetaState = { status: 'loading' } | { status: 'ok'; people: Meta[] } | { status: 'error'; message: string };

const SHOW_LABELS: { key: keyof CardConfig['show']; label: (platform: string) => string }[] = [
    { key: 'avatar', label: () => 'Profile photo' },
    { key: 'heatmap', label: () => 'Activity heatmap' },
    { key: 'stats', label: () => 'Stats' },
    { key: 'breakdown', label: (p) => (p === 'leetcode' ? 'Difficulty split' : 'Top languages') },
    { key: 'badges', label: () => 'Badges' },
    { key: 'qr', label: () => 'QR code' },
];

export function Studio({ initial }: { initial: CardConfig }) {
    const { user } = useAuth();
    const [config, setConfig] = useState<CardConfig>(initial);
    const [meta, setMeta] = useState<MetaState>({ status: 'loading' });
    const [signInOpen, setSignInOpen] = useState(false);
    const [buy, setBuy] = useState<BuyState>({ phase: 'idle' });
    const [upload, setUpload] = useState<{ status: 'idle' | 'uploading' | 'error'; preview?: string; error?: string }>({ status: 'idle' });
    const fileRef = useRef<HTMLInputElement>(null);

    const update = useCallback(<K extends keyof CardConfig>(key: K, value: CardConfig[K]) => setConfig((c) => ({ ...c, [key]: value })), []);
    const usersKey = `${config.platform}:${config.usernames.join(',')}`;

    // Who are we making a card for? Fetch names, avatars and the years they were active.
    useEffect(() => {
        let cancelled = false;
        const [platform, list] = usersKey.split(':');
        Promise.all(
            list.split(',').map(async (u) => {
                const res = await fetch(`/api/stats?username=${encodeURIComponent(u)}&platform=${platform}`);
                const data = await res.json().catch(() => ({}));
                if (!res.ok) throw new Error(data.error || `Could not load @${u}.`);
                return { username: data.username, name: data.name, avatarUrl: data.avatarUrl, availableYears: data.availableYears, breakdownTitle: data.breakdownTitle } as Meta;
            }),
        )
            .then((people) => !cancelled && setMeta({ status: 'ok', people }))
            .catch((err) => !cancelled && setMeta({ status: 'error', message: (err as Error).message }));
        return () => {
            cancelled = true;
        };
    }, [usersKey]);

    // Keep the address bar shareable
    useEffect(() => {
        const q = new URLSearchParams({ u: config.usernames[0], p: config.platform, y: String(config.year), t: config.template, c: config.palette, f: config.font });
        if (config.usernames[1]) q.set('vs', config.usernames[1]);
        if (config.format === 'story') q.set('fmt', 'story');
        window.history.replaceState(window.history.state, '', `/create?${q.toString()}`);
    }, [config.usernames, config.platform, config.year, config.template, config.palette, config.font, config.format]);

    const ready = meta.status === 'ok';
    const preview = usePreview(config, ready);

    const years = useMemo(() => {
        if (meta.status !== 'ok') return [config.year];
        const lists = meta.people.map((p) => (p.availableYears?.length ? p.availableYears : [config.year]));
        const common = lists.reduce((acc, l) => acc.filter((y) => l.includes(y)));
        const all = new Set([...common, config.year]);
        return [...all].sort((a, b) => b - a);
    }, [meta, config.year]);

    const runBuy = useCallback(
        async (u: User) => {
            let purchaseId: string | undefined;
            try {
                setBuy({ phase: 'working', step: 'creating' });
                const r = await buyCard(u, config, (step) => setBuy({ phase: 'working', step }));
                purchaseId = r.purchaseId;
                setBuy({ phase: 'working', step: 'downloading' });
                await downloadPurchase(u, purchaseId);
                setBuy({ phase: 'done', purchaseId, paidVia: r.paidVia });
            } catch (err) {
                if (err instanceof CheckoutCancelled) return setBuy({ phase: 'idle' });
                setBuy({ phase: 'error', message: (err as Error).message, purchaseId });
            }
        },
        [config],
    );

    const startBuy = () => {
        if (user) return void runBuy(user);
        setSignInOpen(true);
    };

    const downloadAgain = async (purchaseId: string) => {
        const u = user ?? auth?.currentUser;
        if (!u) return setSignInOpen(true);
        try {
            setBuy({ phase: 'working', step: 'downloading' });
            await downloadPurchase(u, purchaseId);
            setBuy({ phase: 'done', purchaseId });
        } catch (err) {
            setBuy({ phase: 'error', message: (err as Error).message, purchaseId });
        }
    };

    const onFile = async (file: File | undefined) => {
        if (!file) return;
        if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) return setUpload({ status: 'error', error: 'Use a PNG, JPG or WebP photo.' });
        if (file.size > 4 * 1024 * 1024) return setUpload({ status: 'error', error: 'Photos can be up to 4 MB.' });
        const local = URL.createObjectURL(file);
        setUpload({ status: 'uploading', preview: local });
        try {
            const form = new FormData();
            form.set('file', file);
            const res = await fetch('/api/uploads', { method: 'POST', body: form });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(data.error || 'Upload failed.');
            update('uploadId', data.id);
            setUpload({ status: 'idle', preview: local });
        } catch (err) {
            URL.revokeObjectURL(local);
            setUpload({ status: 'error', error: (err as Error).message });
        } finally {
            if (fileRef.current) fileRef.current.value = '';
        }
    };

    const removePhoto = () => {
        if (upload.preview) URL.revokeObjectURL(upload.preview);
        setUpload({ status: 'idle' });
        update('uploadId', null);
    };

    const people = meta.status === 'ok' ? meta.people : [];
    const size = CARD_SIZE[config.format];
    const recapTemplates = TEMPLATES.filter((t) => t.kind === 'recap');
    const working = buy.phase === 'working';

    const buyBar = (
        <div className="flex w-full items-center justify-between gap-4 rounded-full border border-line bg-ink-900/95 p-2 pl-5 backdrop-blur">
            <div className="min-w-0 text-sm">
                <p className="font-medium">
                    HD card <span className="text-fg-muted">{PRICE_LABEL}</span>
                </p>
                <p className="truncate text-xs text-fg-subtle">
                    {size.width} x {size.height} PNG, no watermark
                </p>
            </div>
            <button
                type="button"
                onClick={startBuy}
                disabled={!ready || working || preview.status === 'error'}
                className="flex h-11 shrink-0 items-center gap-2 rounded-full bg-volt px-5 font-semibold text-volt-ink transition hover:bg-[#e0ff6e] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
            >
                <DownloadSimple size={18} weight="bold" />
                Download HD
            </button>
        </div>
    );

    return (
        <div className="lg:grid lg:min-h-[calc(100dvh-64px)] lg:grid-cols-[minmax(0,1fr)_420px]">
            {/* preview */}
            <div className="lg:sticky lg:top-16 lg:flex lg:h-[calc(100dvh-64px)] lg:flex-col lg:items-center lg:justify-center lg:gap-6 lg:p-8">
                <div className="px-5 pb-6 pt-6 lg:contents">
                    {meta.status === 'error' ? (
                        <div role="alert" className="mx-auto flex aspect-[4/5] w-full max-w-[520px] flex-col items-center justify-center gap-4 rounded-[var(--radius-tile)] border border-line bg-ink-900 p-8 text-center lg:h-[min(calc(100dvh-190px),760px)] lg:w-auto">
                            <WarningCircle size={32} className="text-danger" />
                            <p className="max-w-[34ch] text-fg-muted">{meta.message}</p>
                            <Link href={config.kind === 'battle' ? '/battle' : '/'} className="flex h-11 items-center gap-2 rounded-full bg-fg px-5 font-medium text-ink-950">
                                <ArrowLeft size={16} /> Try another username
                            </Link>
                        </div>
                    ) : (
                        <PreviewPane
                            {...preview}
                            format={config.format}
                            alt={`Watermarked preview of the ${config.template} card for ${config.usernames.join(' and ')}`}
                        />
                    )}
                    <div className="hidden w-full max-w-[560px] lg:block">{buyBar}</div>
                </div>
            </div>

            {/* controls */}
            <aside aria-label="Card options" className="border-t border-line bg-ink-900 pb-28 lg:border-l lg:border-t-0 lg:pb-8">
                <Section title={config.kind === 'battle' ? 'Battle' : 'Developer'} aside={<Link href={config.kind === 'battle' ? '/battle' : '/'} className="text-sm text-fg-muted underline-offset-4 hover:text-fg hover:underline">Change</Link>}>
                    <div className="flex flex-col gap-3">
                        {(people.length ? people : config.usernames.map((u) => ({ username: u, name: '', avatarUrl: '' }))).map((p) => (
                            <div key={p.username} className="flex items-center gap-3">
                                {p.avatarUrl ? (
                                    <Image src={p.avatarUrl} alt="" width={40} height={40} unoptimized className="size-10 rounded-full ring-1 ring-white/10" />
                                ) : (
                                    <div className="size-10 animate-pulse rounded-full bg-ink-700" />
                                )}
                                <div className="min-w-0">
                                    <p className="truncate font-medium">{p.name || p.username}</p>
                                    <p className="truncate font-mono text-xs text-fg-subtle">
                                        @{p.username} on {config.platform === 'leetcode' ? 'LeetCode' : 'GitHub'}
                                    </p>
                                </div>
                            </div>
                        ))}
                    </div>
                    <label className="mt-5 block">
                        <span className="mb-2 block text-sm text-fg-muted">Year</span>
                        <span className="relative block">
                            <select
                                value={config.year}
                                onChange={(e) => update('year', Number(e.target.value))}
                                className="h-11 w-full appearance-none rounded-full border border-line-strong bg-ink-950 px-5 font-mono text-sm text-fg focus:border-volt focus:outline-none focus:ring-4 focus:ring-volt/15"
                            >
                                {years.map((y) => (
                                    <option key={y} value={y}>
                                        {y}
                                    </option>
                                ))}
                            </select>
                            <CaretDown size={14} aria-hidden className="pointer-events-none absolute right-5 top-1/2 -translate-y-1/2 text-fg-muted" />
                        </span>
                    </label>
                </Section>

                {config.kind === 'recap' ? (
                    <Section title="Layout">
                        <div className="grid grid-cols-2 gap-2">
                            {recapTemplates.map((t) => (
                                <button
                                    key={t.id}
                                    type="button"
                                    aria-pressed={config.template === t.id}
                                    onClick={() => setConfig((c) => ({ ...c, template: t.id, font: c.template === t.id ? c.font : t.defaultFont }))}
                                    className={clsx(
                                        'rounded-[var(--radius-tile)] border p-3.5 text-left transition',
                                        config.template === t.id ? 'border-volt bg-volt/5' : 'border-line hover:border-line-strong',
                                    )}
                                >
                                    <span className="block text-sm font-medium">{t.name}</span>
                                    <span className="mt-0.5 block text-xs leading-snug text-fg-muted">{t.blurb}</span>
                                </button>
                            ))}
                        </div>
                    </Section>
                ) : null}

                <Section title="Palette" aside={<span className="text-sm text-fg-subtle">{PALETTES.find((p) => p.id === config.palette)?.name}</span>}>
                    <div className="grid grid-cols-5 gap-2.5">
                        {PALETTES.map((p) => (
                            <button
                                key={p.id}
                                type="button"
                                aria-label={`${p.name} palette`}
                                aria-pressed={config.palette === p.id}
                                title={p.name}
                                onClick={() => update('palette', p.id)}
                                className={clsx(
                                    'relative aspect-[4/5] overflow-hidden rounded-[10px] ring-offset-2 ring-offset-ink-900 transition',
                                    config.palette === p.id ? 'ring-2 ring-volt' : 'ring-1 ring-white/10 hover:ring-white/30',
                                )}
                                style={{ backgroundImage: `linear-gradient(160deg, ${p.bg[0]}, ${p.bg[1]})` }}
                            >
                                <span className="absolute left-1.5 top-1.5 size-2 rounded-full" style={{ backgroundColor: p.accent }} />
                                <span className="absolute inset-x-1.5 bottom-1.5 flex gap-0.5">
                                    {p.heat.map((h) => (
                                        <span key={h} className="h-2 flex-1 rounded-[2px]" style={{ backgroundColor: h }} />
                                    ))}
                                </span>
                            </button>
                        ))}
                    </div>
                </Section>

                <Section title="Typeface">
                    <div className="grid grid-cols-3 gap-2">
                        {FONTS.map((f) => (
                            <button
                                key={f.id}
                                type="button"
                                aria-pressed={config.font === f.id}
                                onClick={() => update('font', f.id)}
                                className={clsx(
                                    'flex h-12 items-center justify-center rounded-full border px-2 text-sm transition',
                                    config.font === f.id ? 'border-volt bg-volt/5 text-fg' : 'border-line text-fg-muted hover:border-line-strong hover:text-fg',
                                )}
                            >
                                <span className={FONT_CLASS[f.id]}>{f.name}</span>
                            </button>
                        ))}
                    </div>
                </Section>

                <Section title="Size">
                    <Segmented
                        label="Card size"
                        value={config.format}
                        onChange={(v) => update('format', v)}
                        options={[
                            { value: 'card', label: 'Feed', hint: '4:5' },
                            { value: 'story', label: 'Story', hint: '9:16' },
                        ]}
                    />
                </Section>

                <Section title="Show on card">
                    <div className="flex flex-col">
                        {SHOW_LABELS.filter((s) => config.kind === 'recap' || ['avatar', 'heatmap', 'stats', 'qr'].includes(s.key)).map((s) => (
                            <Switch
                                key={s.key}
                                label={s.label(config.platform)}
                                checked={config.show[s.key]}
                                onChange={(v) => setConfig((c) => ({ ...c, show: { ...c.show, [s.key]: v } }))}
                            />
                        ))}
                    </div>
                    {config.show.qr ? (
                        <div className="mt-4">
                            <p className="mb-2 text-sm text-fg-muted">QR code opens</p>
                            <Segmented
                                label="QR code target"
                                value={config.qrTarget}
                                onChange={(v) => update('qrTarget', v)}
                                options={[
                                    { value: 'profile', label: config.platform === 'leetcode' ? 'LeetCode profile' : 'GitHub profile' },
                                    { value: 'devrecap', label: 'devrecap.site' },
                                ]}
                            />
                        </div>
                    ) : null}
                </Section>

                <Section title="Your line" aside={<span className="font-mono text-xs text-fg-subtle tabular">{config.quote.length}/100</span>}>
                    <label htmlFor="quote" className="sr-only">
                        A short line about your year
                    </label>
                    <textarea
                        id="quote"
                        rows={2}
                        maxLength={100}
                        value={config.quote}
                        onChange={(e) => update('quote', e.target.value.replace(/\s+/g, ' '))}
                        placeholder="Shipped more than I planned to."
                        className="w-full resize-none rounded-[var(--radius-tile)] border border-line-strong bg-ink-950 px-4 py-3 text-sm text-fg placeholder:text-fg-subtle focus:border-volt focus:outline-none focus:ring-4 focus:ring-volt/15"
                    />
                    <p className="mt-2 text-xs text-fg-subtle">Optional. Latin letters, numbers and punctuation.</p>
                </Section>

                <Section title="Background photo">
                    <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" id="bg-photo" onChange={(e) => onFile(e.target.files?.[0])} />
                    {config.uploadId || upload.status === 'uploading' ? (
                        <div className="flex items-center gap-3">
                            {upload.preview ? (
                                // eslint-disable-next-line @next/next/no-img-element -- local object URL
                                <img src={upload.preview} alt="" className="size-14 rounded-lg object-cover ring-1 ring-white/10" />
                            ) : (
                                <div className="size-14 rounded-lg bg-ink-700" />
                            )}
                            <div className="min-w-0 flex-1 text-sm">
                                <p aria-live="polite" className="font-medium">{upload.status === 'uploading' ? 'Uploading…' : 'Photo added'}</p>
                                <p className="text-xs text-fg-subtle">Darkened so your stats stay readable</p>
                            </div>
                            <button
                                type="button"
                                onClick={removePhoto}
                                disabled={upload.status === 'uploading'}
                                aria-label="Remove photo"
                                className="grid size-10 place-items-center rounded-full border border-line text-fg-muted hover:text-fg disabled:opacity-50"
                            >
                                <Trash size={16} />
                            </button>
                        </div>
                    ) : (
                        <label
                            htmlFor="bg-photo"
                            className="flex h-12 cursor-pointer items-center justify-center gap-2 rounded-full border border-dashed border-line-strong text-sm text-fg-muted transition hover:border-fg-subtle hover:text-fg"
                        >
                            <ImageSquare size={18} /> Upload a photo
                        </label>
                    )}
                    {upload.status === 'error' ? (
                        <p role="alert" className="mt-2 text-sm text-danger">
                            {upload.error}
                        </p>
                    ) : (
                        <p className="mt-2 text-xs text-fg-subtle">PNG, JPG or WebP, up to 4 MB.</p>
                    )}
                </Section>
            </aside>

            {/* mobile buy bar */}
            <div className="fixed inset-x-0 bottom-0 z-30 p-3 lg:hidden">{buyBar}</div>

            <SignInDialog
                open={signInOpen}
                onClose={() => setSignInOpen(false)}
                reason={`Sign in to buy the HD card for ${PRICE_LABEL}. Your cards stay in your account, so you can download them again later.`}
                onSignedIn={() => {
                    const u = auth?.currentUser;
                    if (u) void runBuy(u);
                }}
            />
            <BuyDialog state={buy} onClose={() => setBuy({ phase: 'idle' })} onDownloadAgain={downloadAgain} onRetry={startBuy} />
        </div>
    );
}
