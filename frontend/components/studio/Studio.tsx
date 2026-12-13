'use client';
import Link from 'next/link';
import { useState, useRef, useCallback, useEffect, useMemo, useReducer } from 'react';
import {
    ArrowCounterClockwise,
    ArrowClockwise,
    ArrowsOutSimple,
    CaretLeft,
    CaretRight,
    Shuffle,
    ArrowRight,
    DownloadSimple,
    X,
    WhatsappLogo,
    LinkedinLogo,
    XLogo,
    Copy,
    CheckCircle,
} from '@phosphor-icons/react';
import {
    FONTS,
    PALETTES,
    THEME_GROUPS,
    TEXTURES,
    paletteById,
    TEMPLATES,
    CARD_SIZE,
    cardConfigSchema,
    type CardConfig,
} from '@/lib/cards/catalog';
import { CardImage } from '@/components/cards/CardImage';
import { Match } from './Match';
import { metrics } from '@/lib/cards/metrics';
import type { RecapStats } from '@/lib/stats/types';
import { useAuth } from '@/components/auth/AuthProvider';
import { SignInDialog } from '@/components/auth/SignInDialog';
import { auth } from '@/lib/firebase';
import { buyCard, CheckoutCancelled, downloadPurchase } from '@/lib/client/checkout';
import { PRICE_LABEL } from '@/lib/pricing';
import { Price } from '@/components/site/Price';
import { PreviewPane, usePreview } from './PreviewPane';
import { BuyDialog, type BuyState } from './BuyDialog';
import { Segmented, Switch } from './controls';
import { FONT_CLASS } from './fonts';
import type { User } from 'firebase/auth';

type MetaState = { status: 'loading' } | { status: 'ok'; people: RecapStats[] } | { status: 'error'; message: string };
type History = { back: CardConfig[]; current: CardConfig; next: CardConfig[] };
type Change = 'undo' | 'redo' | { restore: CardConfig } | ((c: CardConfig) => CardConfig);
function reduce(s: History, action: Change): History {
    if (action === 'undo')
        return s.back.length ? { back: s.back.slice(0, -1), current: s.back.at(-1)!, next: [s.current, ...s.next] } : s;
    if (action === 'redo') return s.next.length ? { next: s.next.slice(1), current: s.next[0], back: [...s.back, s.current] } : s;
    if (typeof action === 'object') return { back: [], current: action.restore, next: [] };
    return { back: [...s.back.slice(-59), s.current], current: action(s.current), next: [] };
}
// One card design per kind (the original Classic recap and Versus battle), so the studio starts at themes
const tabs = ['Colors', 'Texture', 'Typography', 'Content', 'Background', 'Effects', 'Export'];
export function Studio({ initial, example = false }: { initial: CardConfig; example?: boolean }) {
    const { user } = useAuth();
    const [history, setConfig] = useReducer(reduce, { back: [], current: initial, next: [] });
    const config = history.current;
    const [restored, restore] = useState(false);
    const [tab, setTab] = useState('Colors');
    const [group, setGroup] = useState('all');
    const [expanded, expand] = useState(false);
    const review = useRef<HTMLDialogElement>(null);
    const full = useRef<HTMLDialogElement>(null);
    const usersKey = JSON.stringify([example, initial.platform, ...initial.usernames]);
    const key = 'devrecap:draft:' + usersKey;
    useEffect(() => {
        try {
            const draft = cardConfigSchema.safeParse(JSON.parse(sessionStorage.getItem(key) || 'null'));
            if (
                draft.success &&
                JSON.stringify([example, draft.data.platform, ...draft.data.usernames]) === usersKey &&
                draft.data.year === initial.year &&
                draft.data.template === initial.template &&
                draft.data.palette === initial.palette &&
                draft.data.font === initial.font &&
                draft.data.format === initial.format
            )
                setConfig({ restore: draft.data });
        } catch {}
        queueMicrotask(() => restore(true));
    }, [key, initial, example, usersKey]);
    useEffect(() => {
        if (!restored) return;
        try {
            sessionStorage.setItem(key, JSON.stringify(config));
        } catch {}
        const q = new URLSearchParams({
            u: config.usernames[0],
            p: config.platform,
            y: String(config.year),
            t: config.template,
            c: config.palette,
            f: config.font,
            fmt: config.format,
        });
        if (config.usernames[1]) q.set('vs', config.usernames[1]);
        if (example) q.set('example', '1');
        window.history.replaceState(window.history.state, '', '/create?' + q);
    }, [config, key, example, restored]);
    const [meta, setMeta] = useState<MetaState>({ status: 'loading' });
    const [signInOpen, setSignInOpen] = useState(false);
    const [buy, setBuy] = useState<BuyState>({ phase: 'idle' });
    const [upload, setUpload] = useState<{ status: 'idle' | 'uploading' | 'error'; preview?: string; error?: string }>({
        status: 'idle',
    });
    const [zoom, setZoom] = useState(1);
    const [manual, setManual] = useState('');
    const [copied, setCopied] = useState(false);
    const fileRef = useRef<HTMLInputElement>(null);

    const update = useCallback(
        <K extends keyof CardConfig>(key: K, value: CardConfig[K]) => setConfig((c) => ({ ...c, [key]: value })),
        [],
    );

    useEffect(() => {
        const controller = new AbortController();
        const [demo, platform, ...handles] = JSON.parse(usersKey);
        Promise.all(
            handles.map(async (u: string, i: number) => {
                const q = new URLSearchParams({ username: u, platform, year: String(config.year) });
                if (demo) q.set('example', String(i));
                const r = await fetch('/api/stats?' + q, { signal: controller.signal });
                const data = await r.json();
                if (!r.ok) throw Error(data.error);
                return data as RecapStats;
            }),
        )
            .then((people) => {
                if (!controller.signal.aborted) setMeta({ status: 'ok', people });
            })
            .catch((e) => {
                if (!controller.signal.aborted) setMeta({ status: 'error', message: e.message });
            });
        return () => controller.abort();
    }, [usersKey, config.year]);
    const ready = meta.status === 'ok' && restored && meta.people.every((p) => p.year === config.year);
    const preview = usePreview(config, ready, example);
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
        if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type))
            return setUpload({ status: 'error', error: 'Use a PNG, JPG or WebP photo.' });
        if (file.size > 4 * 1024 * 1024) return setUpload({ status: 'error', error: 'Photos can be up to 4 MB.' });
        const local = URL.createObjectURL(file);
        setUpload({ status: 'uploading', preview: local });
        try {
            const form = new FormData();
            form.set('file', file);
            const res = await fetch('/api/uploads', { method: 'POST', body: form });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(data.error || 'Upload failed.');
            setConfig((c) => ({ ...c, uploadId: data.id, intensity: c.intensity ?? 75 }));
            setUpload({ status: 'idle', preview: local });
        } catch (err) {
            URL.revokeObjectURL(local);
            setUpload({ status: 'error', error: (err as Error).message });
        } finally {
            if (fileRef.current) fileRef.current.value = '';
        }
    };

    useEffect(() => {
        const url = upload.preview;
        return () => {
            if (url) URL.revokeObjectURL(url);
        };
    }, [upload.preview]);
    const removePhoto = () => {
        if (upload.preview) URL.revokeObjectURL(upload.preview);
        setUpload({ status: 'idle' });
        update('uploadId', null);
    };

    // Shares point at free pages (public recap page, or the battle studio), never the HD file
    const share = () => {
        const origin = window.location.origin;
        if (example) return { url: window.location.href, text: 'Explore a sample edition on DevRecap' };
        const [a, b] = config.usernames;
        const label = config.platform === 'leetcode' ? 'LeetCode' : 'GitHub';
        if (config.kind === 'battle') {
            const q = new URLSearchParams({ u: a, vs: b, p: config.platform, y: String(config.year) });
            return {
                url: `${origin}/create?${q.toString()}`,
                text: `@${a} vs @${b}: who had the better ${config.year} on ${label}?`,
            };
        }
        return {
            url: `${origin}/u/${config.platform}/${encodeURIComponent(a)}?y=${config.year}`,
            text: `My ${config.year} ${label} recap, made with DevRecap`,
        };
    };

    const shareTo = (where: 'whatsapp' | 'x' | 'linkedin') => {
        const { url, text } = share();
        const target =
            where === 'whatsapp'
                ? `https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`
                : where === 'x'
                  ? `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`
                  : `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`;
        window.open(target, '_blank', 'noopener,noreferrer');
    };

    const copyLink = async () => {
        try {
            await navigator.clipboard.writeText(share().url);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch {
            setManual(share().url);
        }
    };

    const nativeShare = async () => {
        const { url, text } = share();
        if (navigator.share) {
            await navigator.share({ title: 'DevRecap', text, url }).catch(() => {});
        } else {
            await copyLink();
        }
    };

    const current = TEMPLATES.find((t) => t.id === config.template)!;
    const modern = !!current.preset;
    const themeName = PALETTES.find((p) => p.id === config.palette)?.name ?? current.name;
    // The arrows and Surprise me move through themes: the card design stays the original one
    // A whole theme: its colours and its own art
    const theme = (id: string) => setConfig((c) => ({ ...c, palette: id, accent: undefined, texture: undefined }));
    // Colours only: keep whatever texture is showing now
    const color = (id: string) =>
        setConfig((c) => ({ ...c, palette: id, accent: undefined, texture: c.texture ?? paletteById(c.palette).pattern }));
    const texture = config.texture ?? paletteById(config.palette).pattern;
    function step(n: number) {
        const i = PALETTES.findIndex((p) => p.id === config.palette);
        theme(PALETTES[(i + n + PALETTES.length) % PALETTES.length].id);
    }
    function surprise() {
        const choices = PALETTES.filter((p) => p.id !== config.palette);
        theme(choices[Math.floor(Math.random() * choices.length)].id);
    }
    const dimensions = CARD_SIZE[config.format];
    const canBuy = ready && preview.status === 'ready' && buy.phase !== 'working' && upload.status !== 'uploading';
    const battle = config.kind === 'battle';
    const sampleLink = '/create?t=' + config.template + '&c=' + config.palette + '&f=' + config.font + '&fmt=' + config.format;
    const buyBar = (
        <div className="export-bar">
            <div>
                <b>
                    {example ? (
                        'Sample card'
                    ) : (
                        <>
                            {themeName} · <Price />
                        </>
                    )}
                </b>
                <small>
                    {dimensions.width} × {dimensions.height} PNG
                </small>
            </div>
            {example ? (
                <Link href={battle ? '/battle' : sampleLink} className="action compact">
                    Use my profile <ArrowRight />
                </Link>
            ) : (
                <button className="action" disabled={!canBuy} onClick={() => review.current?.showModal()}>
                    <DownloadSimple size={20} /> Download HD
                </button>
            )}
        </div>
    );
    const toggles: { key: keyof CardConfig['show']; label: string }[] = [
        { key: 'avatar', label: 'Profile photo' },
        // the battle card only has room for both heatmaps in the story format
        ...(battle && config.format !== 'story' ? [] : [{ key: 'heatmap' as const, label: 'Activity' }]),
        { key: 'stats', label: 'Statistics' },
        { key: 'qr', label: 'QR code' },
    ];
    if (!battle) toggles.push({ key: 'badges', label: 'Badges' });
    if (!battle && (modern || current.id === 'classic')) toggles.push({ key: 'bio', label: 'Profile bio' });
    if (!battle && !['classic', 'poster'].includes(current.id))
        toggles.push({ key: 'breakdown', label: config.platform === 'github' ? 'Top languages' : 'Difficulty · lifetime' });
    return (
        <div className="studio">
            <section className={'canvas ' + (expanded ? 'short' : '')}>
                <div className="toolbar">
                    <button className="tool" aria-label="Undo" disabled={!history.back.length} onClick={() => setConfig('undo')}>
                        <ArrowCounterClockwise />
                    </button>
                    <button className="tool" aria-label="Redo" disabled={!history.next.length} onClick={() => setConfig('redo')}>
                        <ArrowClockwise />
                    </button>
                    <button
                        className="tool"
                        onClick={() => {
                            setConfig(() => initial);
                            setUpload({ status: 'idle' });
                        }}
                    >
                        Reset
                    </button>
                    <button className="tool" onClick={surprise}>
                        <Shuffle /> Surprise me
                    </button>
                    <button
                        className="tool"
                        aria-label="Fullscreen preview"
                        disabled={!preview.url}
                        onClick={() => full.current?.showModal()}
                    >
                        <ArrowsOutSimple />
                    </button>
                </div>
                <div className="artboard">
                    <button className="circle" aria-label="Previous theme" onClick={() => step(-1)}>
                        <CaretLeft />
                    </button>
                    <div className="zoom" style={{ transform: 'scale(' + zoom + ')' }}>
                        {meta.status === 'error' ? (
                            <div role="alert" className="sheet">
                                <p>{meta.message}</p>
                                <Link className="action" href={battle ? '/battle' : '/create'}>
                                    Try another profile
                                </Link>
                            </div>
                        ) : (
                            <PreviewPane {...preview} format={config.format} alt={themeName + ' card preview'} />
                        )}
                    </div>
                    <button className="circle" aria-label="Next theme" onClick={() => step(1)}>
                        <CaretRight />
                    </button>
                </div>
                <div className="canvas-bottom">
                    <label>
                        Zoom{' '}
                        <input
                            type="range"
                            min=".6"
                            max="1.15"
                            step=".05"
                            value={zoom}
                            onChange={(e) => setZoom(+e.target.value)}
                        />{' '}
                        {Math.round(zoom * 100)}%
                    </label>
                    {buyBar}
                </div>
            </section>
            <aside className="inspector">
                <button className="grip" onClick={() => expand(!expanded)}>
                    {expanded ? 'Larger preview' : 'More controls'}
                </button>
                <div className="between">
                    <div>
                        <span className="eyebrow">
                            {example ? 'Sample data' : config.platform} / {battle ? 'Battle' : 'Studio'}
                        </span>
                        <h2>{config.usernames.join(' vs ')}</h2>
                    </div>
                    <Link className="tool" href={battle ? '/battle' : '/create'}>
                        Change
                    </Link>
                    <select aria-label="Year" value={config.year} onChange={(e) => update('year', +e.target.value)}>
                        {years.map((y) => (
                            <option key={y}>{y}</option>
                        ))}
                    </select>
                </div>
                {battle && meta.status === 'ok' ? <Match key={config.year} people={meta.people} /> : null}
                <div className="filters">
                    {tabs
                        .filter((t) => modern || t !== 'Effects' || current.id === 'classic')
                        .map((t) => (
                            <button
                                key={t}
                                aria-pressed={t === tab}
                                onClick={(e) => {
                                    setTab(t);
                                    e.currentTarget.scrollIntoView({ block: 'nearest', inline: 'center' });
                                }}
                            >
                                {t}
                            </button>
                        ))}
                </div>
                {meta.status === 'ok' && meta.people.some((p) => p.calendarPrivate) ? (
                    <p className="note">The yearly calendar is private. Only recent public data is included.</p>
                ) : null}
                <div className="edit">
                    {tab === 'Colors' ? (
                        <>
                            <p className="note">Changes the colours only. Pick the background art under Texture.</p>
                            <label className="field">
                                Collection
                                <select value={group} onChange={(e) => setGroup(e.target.value)}>
                                    <option value="all">All colours</option>
                                    {THEME_GROUPS.map((g) => (
                                        <option key={g.id} value={g.id}>
                                            {g.name}
                                        </option>
                                    ))}
                                </select>
                            </label>
                            <div className="layouts">
                                {PALETTES.filter((p) => group === 'all' || group === p.group).map((p) => (
                                    <button key={p.id} aria-pressed={config.palette === p.id} onClick={() => color(p.id)}>
                                        <div
                                            className="color-chip"
                                            style={{ background: 'linear-gradient(160deg,' + p.bg.join(',') + ')' }}
                                        >
                                            {[p.accent, p.heat[2], p.heat[0], p.text].map((c, i) => (
                                                <i key={i} style={{ background: c }} />
                                            ))}
                                        </div>
                                        <b>{p.name}</b>
                                    </button>
                                ))}
                            </div>
                        </>
                    ) : null}
                    {tab === 'Texture' ? (
                        <>
                            <p className="note">Background art, shown in your current colours.</p>
                            <div className="layouts textures">
                                {TEXTURES.map((t) => (
                                    <button
                                        key={t.id}
                                        aria-pressed={texture === t.id}
                                        onClick={() => update('texture', t.id)}
                                    >
                                        {/* eslint-disable-next-line @next/next/no-img-element -- small server-drawn swatch */}
                                        <img
                                            src={'/api/cards/texture/' + t.id + '?c=' + config.palette}
                                            alt=""
                                            width={240}
                                            height={300}
                                            loading="lazy"
                                        />
                                        <b>{t.name}</b>
                                    </button>
                                ))}
                            </div>
                        </>
                    ) : null}
                    {tab === 'Typography' ? (
                        <div className="layouts">
                            {FONTS.map((f) => (
                                <button key={f.id} aria-pressed={config.font === f.id} onClick={() => update('font', f.id)}>
                                    <span className={FONT_CLASS[f.id]}>Aa 123</span>
                                    <small>{f.name}</small>
                                </button>
                            ))}
                        </div>
                    ) : null}
                    {tab === 'Content' ? (
                        <>
                            {toggles.map(({ key, label }) => (
                                <Switch
                                    key={key}
                                    label={label}
                                    checked={config.show[key]}
                                    onChange={(v) => update('show', { ...config.show, [key]: v })}
                                />
                            ))}
                            {modern && !battle && config.show.stats && meta.status === 'ok' ? (
                                <label className="field">
                                    Featured statistic
                                    <select
                                        value={config.metric || 'auto'}
                                        onChange={(e) => update('metric', e.target.value as CardConfig['metric'])}
                                    >
                                        <option value="auto">Automatic</option>
                                        {metrics(meta.people[0]).map((m) => (
                                            <option key={m.key} value={m.key}>
                                                {m.label} · {m.value}
                                            </option>
                                        ))}
                                    </select>
                                </label>
                            ) : null}
                            {config.show.heatmap && (modern || current.id === 'classic') ? (
                                <label className="field">
                                    Activity chart
                                    <select
                                        value={config.activity}
                                        onChange={(e) => update('activity', e.target.value as CardConfig['activity'])}
                                    >
                                        {['heatmap', 'line', 'bar', 'monthly'].map((a) => (
                                            <option key={a}>{a}</option>
                                        ))}
                                    </select>
                                </label>
                            ) : null}
                            {config.show.qr ? (
                                <Segmented
                                    label="QR destination"
                                    options={[
                                        { value: 'profile', label: 'Profile' },
                                        { value: 'devrecap', label: 'DevRecap' },
                                    ]}
                                    value={config.qrTarget}
                                    onChange={(v) => update('qrTarget', v)}
                                />
                            ) : null}
                            {modern && !battle && config.show.bio ? (
                                <label className="field">
                                    Bio
                                    <input
                                        value={config.about || ''}
                                        maxLength={80}
                                        placeholder="Automatic summary"
                                        onChange={(e) => update('about', e.target.value)}
                                    />
                                </label>
                            ) : null}
                            <label className="field">
                                Quote · {config.quote.length}/100
                                <textarea
                                    maxLength={100}
                                    value={config.quote}
                                    onChange={(e) => update('quote', e.target.value)}
                                />
                            </label>
                        </>
                    ) : null}
                    {tab === 'Background' ? (
                        <>
                            <label className="field">
                                Background image · PNG, JPEG or WebP up to 4 MB
                                <input
                                    type="file"
                                    accept="image/png,image/jpeg,image/webp"
                                    ref={fileRef}
                                    onChange={(e) => onFile(e.target.files?.[0])}
                                />
                            </label>
                            {upload.status === 'uploading' ? 'Uploading…' : upload.error}
                            {config.uploadId ? (
                                <button className="quiet" onClick={removePhoto}>
                                    Remove photo
                                </button>
                            ) : null}
                            {config.uploadId ? (
                                <label className="field">
                                    Photo strength · {config.intensity ?? 75}%
                                    <input
                                        type="range"
                                        min={0}
                                        max={100}
                                        step={5}
                                        value={config.intensity ?? 75}
                                        onChange={(e) => update('intensity', +e.target.value)}
                                    />
                                </label>
                            ) : null}
                            <p className="note">Only upload photos you have the right to use.</p>
                        </>
                    ) : null}
                    {tab === 'Effects' ? (
                        <>
                            <Switch checked={config.elite} onChange={(v) => update('elite', v)} label="Gold treatment" />
                            {modern ? (
                                <>
                                    <label className="field">
                                        Frame
                                        <select
                                            value={config.border || 'plain'}
                                            onChange={(e) => update('border', e.target.value as CardConfig['border'])}
                                        >
                                            <option>plain</option>
                                            <option>double</option>
                                            <option>corners</option>
                                        </select>
                                    </label>
                                    <label className="field">
                                        Accent
                                        <input
                                            type="color"
                                            style={{ height: 65 }}
                                            value={config.accent || PALETTES.find((p) => p.id === config.palette)!.accent}
                                            onChange={(e) => update('accent', e.target.value)}
                                        />
                                    </label>
                                    <button className="quiet" onClick={() => update('accent', undefined)}>
                                        Restore accent
                                    </button>
                                </>
                            ) : null}
                        </>
                    ) : null}
                    {tab === 'Export' ? (
                        <>
                            <Segmented
                                label="Format"
                                options={[
                                    { value: 'card', label: 'Feed 4:5' },
                                    { value: 'story', label: 'Story 9:16' },
                                ]}
                                value={config.format}
                                onChange={(v) => update('format', v)}
                            />
                            <p className="note my-5">
                                Share the public {example ? 'sample' : battle ? 'matchup' : 'recap'}. Your custom quote and photo
                                stay private.
                            </p>
                            <div className="actions">
                                <button className="quiet" onClick={nativeShare}>
                                    Share
                                </button>
                                <button aria-label="Copy link" className="circle" onClick={copyLink}>
                                    {copied ? <CheckCircle /> : <Copy />}
                                </button>
                                {(['x', 'linkedin', 'whatsapp'] as const).map((k, i) => (
                                    <button aria-label={k} key={k} className="circle" onClick={() => shareTo(k)}>
                                        {[<XLogo key="x" />, <LinkedinLogo key="l" />, <WhatsappLogo key="w" />][i]}
                                    </button>
                                ))}
                            </div>
                            {manual ? (
                                <input aria-label="Share link" value={manual} readOnly onFocus={(e) => e.target.select()} />
                            ) : null}
                            <Link href="/purchases" className="quiet mt-6">
                                View my cards
                            </Link>
                        </>
                    ) : null}
                </div>
            </aside>
            <dialog className="sheet fullview" aria-label="Fullscreen preview" ref={full}>
                <button className="circle" aria-label="Close" onClick={() => full.current?.close()}>
                    <X />
                </button>
                {preview.url ? <CardImage src={preview.url} alt="Preview" format={config.format} /> : null}
            </dialog>
            <dialog className="sheet" aria-label="Confirm purchase" ref={review}>
                <button className="circle float-right" aria-label="Cancel" onClick={() => review.current?.close()}>
                    <X />
                </button>
                <h2>Your card</h2>
                <p>
                    {themeName} · {config.year} · {config.usernames.join(' vs ')}
                </p>
                <div className="mx-auto max-w-52">
                    {preview.url ? <CardImage src={preview.url} alt="Final design preview" format={config.format} /> : null}
                </div>
                <p>
                    One watermark-free {dimensions.width} × {dimensions.height} PNG. Re-download from My cards. Any unused legacy
                    credit is applied first.
                </p>
                <button
                    className="action w-full"
                    disabled={!canBuy}
                    onClick={() => {
                        review.current?.close();
                        startBuy();
                    }}
                >
                    {user ? 'Continue' : 'Sign in to continue'} · {PRICE_LABEL}
                </button>
            </dialog>
            <SignInDialog
                open={signInOpen}
                onClose={() => setSignInOpen(false)}
                onSignedIn={() => {
                    if (auth?.currentUser) void runBuy(auth.currentUser);
                }}
            />
            <BuyDialog state={buy} onClose={() => setBuy({ phase: 'idle' })} onDownloadAgain={downloadAgain} onRetry={startBuy} />
        </div>
    );
}
