import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { ArrowRight, Sword } from '@phosphor-icons/react/ssr';
import { SiteHeader } from '@/components/site/SiteHeader';
import { SiteFooter } from '@/components/site/SiteFooter';
import { CardImage } from '@/components/cards/CardImage';
import { sampleCardUrl } from '@/lib/cards/urls';
import { getStats, StatsError, type Platform } from '@/lib/stats';
import { MONTHS } from '@/lib/stats/derive';

type Params = Promise<{ platform: string; username: string }>;

const load = cache(async (platformParam: string, username: string, year?: number) => {
    if (platformParam !== 'github' && platformParam !== 'leetcode') return null;
    try {
        return await getStats(platformParam as Platform, decodeURIComponent(username), year);
    } catch (err) {
        if (err instanceof StatsError && (err.status === 404 || err.status === 400)) return null;
        throw err;
    }
});

const platformName = (p: string) => (p === 'leetcode' ? 'LeetCode' : 'GitHub');

export async function generateMetadata({
    params,
    searchParams,
}: {
    params: Params;
    searchParams: Promise<{ y?: string }>;
}): Promise<Metadata> {
    const { platform, username } = await params;
    const s = await load(platform, username, Number((await searchParams).y) || undefined);
    if (!s) return { title: 'Developer not found', robots: { index: false } };
    const title = `${s.name || s.username}'s ${s.year} on ${platformName(s.platform)}`;
    const description = `${s.total.toLocaleString('en-US')} ${s.totalLabel}, a ${s.longestStreak}-day best streak and ${s.activeDays} active days in ${s.year}. Make your own card on DevRecap.`;
    return {
        title,
        description,
        alternates: { canonical: `/u/${s.platform}/${s.username}` },
        openGraph: { title, description, type: 'profile' },
        twitter: { card: 'summary_large_image', title, description },
    };
}

export default async function SharePage({ params, searchParams }: { params: Params; searchParams: Promise<{ y?: string }> }) {
    const { platform, username } = await params;
    const s = await load(platform, username, Number((await searchParams).y) || undefined);
    if (!s) notFound();

    const name = s.name || s.username;
    const facts = [
        { label: s.totalLabel, value: s.total.toLocaleString('en-US') },
        { label: 'best streak', value: `${s.longestStreak} days` },
        { label: 'active days', value: String(s.activeDays) },
        { label: 'best month', value: s.busiestMonth ? MONTHS[s.busiestMonth.month] : '-' },
    ];

    return (
        <>
            <SiteHeader />
            <main
                id="main"
                className="mx-auto grid max-w-[1240px] items-center gap-14 px-5 py-14 md:px-8 lg:min-h-[calc(100dvh-64px)] lg:grid-cols-[1fr_1fr] lg:py-10"
            >
                <div className="rise mx-auto w-full max-w-[460px] lg:order-2 lg:mr-0">
                    <CardImage
                        priority
                        src={sampleCardUrl({
                            users: [s.username],
                            platform: s.platform,
                            template: 'classic',
                            palette: 'iron-tech',
                            font: 'geist',
                            year: s.year,
                        })}
                        alt={`${name}'s ${s.year} recap card`}
                        className="ring-1 ring-white/10 shadow-[0_50px_100px_-40px_rgba(0,0,0,0.95)]"
                    />
                </div>
                <div className="rise rise-delay min-w-0 [overflow-wrap:anywhere] lg:order-1">
                    <span className="eyebrow mb-4">
                        {s.persona} / {s.year}
                    </span>
                    <p className="font-mono text-sm text-fg-subtle">
                        @{s.username} on {platformName(s.platform)}
                    </p>
                    <h1 className="mt-3 max-w-[14ch] text-[44px] font-semibold leading-[1.02] tracking-[-0.045em] sm:text-6xl">
                        {name}&apos;s {s.year}
                    </h1>
                    {s.calendarPrivate ? (
                        <p className="note">The yearly calendar is private. Only available recent submissions are shown.</p>
                    ) : null}
                    <div className="actions mt-5">
                        {s.badges.slice(0, 4).map((b) => (
                            <span key={b} className="rounded-xl border border-line px-3 py-2 text-xs">
                                {b}
                            </span>
                        ))}
                    </div>
                    <dl className="mt-10 grid max-w-[480px] grid-cols-2 gap-x-6 gap-y-7">
                        {facts.map((f) => (
                            <div key={f.label} className="border-l-2 border-volt pl-4">
                                <dt className="text-sm text-fg-muted">{f.label}</dt>
                                <dd className="mt-1 text-3xl font-semibold tracking-tight tabular">{f.value}</dd>
                            </div>
                        ))}
                    </dl>
                    <div className="mt-10 flex flex-col gap-3 sm:flex-row">
                        <Link
                            href={`/create?u=${s.username}&p=${s.platform}&y=${s.year}`}
                            className="group flex h-12 items-center justify-center gap-2 rounded-full bg-volt px-6 font-semibold text-volt-ink transition hover:bg-[#e0ff6e] active:scale-[0.98]"
                        >
                            Open in the studio
                            <ArrowRight size={18} weight="bold" className="transition-transform group-hover:translate-x-0.5" />
                        </Link>
                        <Link
                            href="/battle"
                            className="flex h-12 items-center justify-center gap-2 rounded-full border border-line-strong px-6 font-medium transition hover:bg-ink-850 active:scale-[0.98]"
                        >
                            <Sword size={18} /> Start a battle
                        </Link>
                    </div>
                </div>
            </main>
            <SiteFooter />
        </>
    );
}
