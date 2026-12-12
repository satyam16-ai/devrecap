'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import { LogoMark } from '@/components/brand/Logo';

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
    useEffect(() => {
        console.error(error);
    }, [error]);

    return (
        <main id="main" className="mx-auto flex min-h-[100dvh] max-w-[1240px] flex-col items-start justify-center px-5 md:px-8">
            <span className="eyebrow mb-4">DevRecap / Service error</span><LogoMark className="size-12 text-fg" />
            <h1 className="mt-8 text-4xl font-semibold tracking-[-0.035em] md:text-6xl">We couldn’t load this page.</h1>
            <p className="mt-4 max-w-[44ch] text-lg text-fg-muted">It is on our side. Try again, and if it keeps happening, email support@devrecap.site.</p>
            <div className="mt-9 flex gap-3">
                <button type="button" onClick={reset} className="h-12 rounded-full bg-volt px-6 font-semibold text-volt-ink transition hover:bg-[#e0ff6e]">
                    Try again
                </button>
                <Link href="/" className="inline-flex h-12 items-center rounded-full border border-line-strong px-6 font-medium transition hover:bg-ink-850">
                    Home
                </Link>
            </div>
        </main>
    );
}
