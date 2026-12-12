'use client';

import { useEffect, useRef, useState } from 'react';
import clsx from 'clsx';
import { WarningCircle } from '@phosphor-icons/react';

interface Props {
    src: string;
    alt: string;
    format?: 'card' | 'story';
    className?: string;
    priority?: boolean;
}

// Server-rendered card PNG with a skeleton while it renders and a quiet error state
export function CardImage({ src, alt, format = 'card', className, priority }: Props) {
    const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
    const ref = useRef<HTMLImageElement>(null);

    // The server-rendered <img> can finish loading before hydration, so onLoad never fires
    useEffect(() => {
        const img = ref.current;
        if (img?.complete) setState(img.naturalWidth > 0 ? 'ready' : 'error');
    }, [src]);

    return (
        <div
            className={clsx(
                'relative overflow-hidden rounded-[var(--radius-tile)] bg-ink-850',
                format === 'card' ? 'aspect-[4/5]' : 'aspect-[9/16]',
                className,
            )}
        >
            {state === 'loading' ? <div className="absolute inset-0 animate-pulse bg-ink-800" aria-hidden /> : null}
            {state === 'error' ? (
                <div className="absolute inset-0 grid place-items-center p-6 text-center text-sm text-fg-subtle">
                    <span className="flex flex-col items-center gap-2">
                        <WarningCircle size={22} />
                        Couldn&apos;t load this card
                    </span>
                </div>
            ) : null}
            {/* eslint-disable-next-line @next/next/no-img-element -- server-rendered PNG, already sized */}
            <img
                ref={ref}
                src={src}
                alt={alt}
                loading={priority ? 'eager' : 'lazy'}
                fetchPriority={priority ? 'high' : 'auto'}
                decoding="async"
                draggable={false}
                onLoad={() => setState('ready')}
                onError={() => setState('error')}
                className={clsx(
                    'absolute inset-0 size-full select-none object-cover transition-opacity duration-500',
                    state === 'ready' ? 'opacity-100' : 'opacity-0',
                )}
            />
        </div>
    );
}
