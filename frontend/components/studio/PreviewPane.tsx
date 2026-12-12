'use client';

import { useEffect, useRef, useState } from 'react';
import clsx from 'clsx';
import { motion, useReducedMotion } from 'motion/react';
import { ArrowClockwise, WarningCircle } from '@phosphor-icons/react';
import type { CardConfig } from '@/lib/cards/catalog';

type Status = 'idle' | 'loading' | 'ready' | 'error';

// Debounced, abortable watermarked preview from the server
export function usePreview(config: CardConfig, enabled: boolean, example = false) {
    const [url, setUrl] = useState<string | null>(null);
    const [status, setStatus] = useState<Status>('idle');
    const [error, setError] = useState<string | null>(null);
    const [nonce, setNonce] = useState(0);
    const key = JSON.stringify({ config, example });
    const [completed, complete] = useState('');
    const urls = useRef<string[]>([]);

    useEffect(() => {
        if (!enabled) return;
        const ctrl = new AbortController();
        const timer = setTimeout(async () => {
            setStatus('loading');
            try {
                const res = await fetch('/api/cards/preview', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: key,
                    signal: ctrl.signal,
                });
                if (!res.ok) {
                    const data = await res.json().catch(() => ({}));
                    throw new Error((data as { error?: string }).error || 'Could not render the preview.');
                }
                const next = URL.createObjectURL(await res.blob());
                urls.current.push(next);
                // keep the two most recent object URLs alive for the crossfade
                while (urls.current.length > 2) URL.revokeObjectURL(urls.current.shift()!);
                if (ctrl.signal.aborted) return;
                complete(key);
                setUrl(next);
                setError(null);
                setStatus('ready');
            } catch (err) {
                if (ctrl.signal.aborted) return;
                setError((err as Error).message);
                setStatus('error');
            }
        }, 300);
        return () => {
            clearTimeout(timer);
            ctrl.abort();
        };
    }, [key, enabled, nonce]);

    useEffect(() => () => urls.current.forEach((u) => URL.revokeObjectURL(u)), []);

    return {
        url,
        status: status === 'ready' && key !== completed ? ('loading' as const) : status,
        error,
        retry: () => setNonce((n) => n + 1),
    };
}

export function PreviewPane({
    url,
    status,
    error,
    retry,
    format,
    alt,
}: {
    url: string | null;
    status: Status;
    error: string | null;
    retry: () => void;
    format: CardConfig['format'];
    alt: string;
}) {
    const reduce = useReducedMotion();
    const [shown, setShown] = useState<string | null>(null); // fully faded-in image underneath

    return (
        <div
            className={clsx(
                'relative mx-auto overflow-hidden rounded-[var(--radius-tile)] bg-ink-850 shadow-[0_40px_90px_-40px_rgba(0,0,0,0.95)] ring-1 ring-white/10',
                format === 'story'
                    ? 'aspect-[9/16] h-[44dvh] max-w-full lg:h-[min(calc(100dvh-190px),820px)]'
                    : 'aspect-[4/5] h-[44dvh] max-w-full lg:h-[min(calc(100dvh-190px),760px)]',
            )}
            onContextMenu={(e) => e.preventDefault()}
        >
            {!url && status !== 'error' ? (
                <div className="absolute inset-0 flex flex-col gap-4 p-[7%]" aria-hidden>
                    <div className="flex items-center gap-3">
                        <div className="size-12 animate-pulse rounded-full bg-ink-700" />
                        <div className="h-4 w-1/3 animate-pulse rounded-full bg-ink-700" />
                    </div>
                    <div className="mt-6 h-24 w-2/3 animate-pulse rounded-2xl bg-ink-700" />
                    <div className="mt-auto h-20 animate-pulse rounded-xl bg-ink-800" />
                    <div className="grid grid-cols-4 gap-2">
                        {[0, 1, 2, 3].map((i) => (
                            <div key={i} className="h-16 animate-pulse rounded-xl bg-ink-800" />
                        ))}
                    </div>
                </div>
            ) : null}

            {shown ? (
                // eslint-disable-next-line @next/next/no-img-element -- blob URL from the preview API
                <img
                    src={shown}
                    alt=""
                    aria-hidden
                    draggable={false}
                    className="absolute inset-0 size-full select-none object-cover"
                />
            ) : null}
            {url ? (
                <motion.img
                    key={url}
                    src={url}
                    alt={alt}
                    draggable={false}
                    initial={reduce || !shown ? false : { opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                    onAnimationComplete={() => setShown(url)}
                    onLoad={() => (reduce || !shown) && setShown(url)}
                    className="absolute inset-0 size-full select-none object-cover"
                />
            ) : null}

            {status === 'loading' && url ? (
                <div
                    role="status"
                    className="absolute right-3 top-3 flex items-center gap-2 rounded-full bg-ink-950/85 px-3 py-1.5 text-xs text-fg-muted ring-1 ring-white/10 backdrop-blur"
                >
                    <span className="size-1.5 animate-pulse rounded-full bg-volt" />
                    Rendering
                </div>
            ) : null}

            {status === 'error' ? (
                <div
                    role="alert"
                    className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-ink-900/90 p-8 text-center backdrop-blur-sm"
                >
                    <WarningCircle size={28} className="text-danger" />
                    <p className="max-w-[32ch] text-sm text-fg-muted">{error}</p>
                    <button
                        type="button"
                        onClick={retry}
                        className="flex h-10 items-center gap-2 rounded-full border border-line-strong px-4 text-sm font-medium hover:bg-ink-800"
                    >
                        <ArrowClockwise size={16} /> Try again
                    </button>
                </div>
            ) : null}
        </div>
    );
}
