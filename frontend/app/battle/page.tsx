import Link from 'next/link';
import type { Metadata } from 'next';
import { SiteHeader } from '@/components/site/SiteHeader';
import { SiteFooter } from '@/components/site/SiteFooter';
import { BattleForm } from '@/components/landing/BattleForm';
import { CardImage } from '@/components/cards/CardImage';

import { currentYear } from '@/lib/stats/derive';
import { sampleUrl } from '@/lib/cards/samples';

// Static, but re-rendered hourly so the sample cards move to the new year on 1 January.
export const revalidate = 3600;

export const metadata: Metadata = {
    title: 'Battle mode',
    description: 'Compare two GitHub or LeetCode developers on one card: contributions, streaks, active days and more.',
    alternates: { canonical: '/battle' },
};

export default function BattlePage() {
    const year = currentYear();
    return (
        <>
            <SiteHeader />
            <main id="main" className="relative overflow-hidden">
                <div
                    aria-hidden
                    className="pointer-events-none absolute -left-60 top-20 size-[640px] rounded-full bg-[radial-gradient(closest-side,rgba(138,124,255,0.10),transparent)]"
                />
                <div className="mx-auto grid max-w-[1240px] items-center gap-14 px-5 py-16 md:px-8 lg:min-h-[calc(100dvh-64px)] lg:grid-cols-[1.1fr_1fr] lg:py-10">
                    <div className="rise">
                        <span className="eyebrow mb-5">Battle studio / {year}</span>
                        <h1 className="max-w-[13ch] text-[44px] font-semibold leading-[1.02] tracking-[-0.045em] sm:text-6xl">
                            Two developers. <em>One card.</em>
                        </h1>
                        <p className="mt-6 max-w-[44ch] text-lg leading-relaxed text-fg-muted">
                            Six rounds, scored on real {year} activity. Pick a friend, a teammate or your favourite maintainer.
                        </p>
                        <div className="mt-9">
                            <BattleForm />
                            <Link href="/create?example=1&vs=kaidev" className="tool mt-4">
                                Watch a sample duel →
                            </Link>
                        </div>
                    </div>
                    <div className="rise rise-delay mx-auto w-full max-w-[440px] lg:mr-0 rotate-3">
                        <CardImage
                            priority
                            src={sampleUrl('battle-page', year)}
                            alt="Battle card: Anthony Fu against Sindre Sorhus over six rounds"
                            className="ring-1 ring-white/10 shadow-[0_50px_100px_-40px_rgba(0,0,0,0.95)]"
                        />
                    </div>
                </div>
            </main>
            <SiteFooter />
        </>
    );
}
