import type { Metadata } from 'next';
import { SiteHeader } from '@/components/site/SiteHeader';
import { StartForm } from '@/components/landing/StartForm';
import { Studio } from '@/components/studio/Studio';
import { FONTS, PALETTES, TEMPLATES, defaultConfig } from '@/lib/cards/catalog';
import { currentYear } from '@/lib/stats/derive';

export const metadata: Metadata = {
    title: 'Make your card',
    description: 'Design your GitHub or LeetCode recap card. Free watermarked preview, HD download when you are happy with it.',
    robots: { index: false },
};

type Search = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.trim() || undefined;
const pick = <T extends { id: string }>(list: T[], id?: string) => (id && list.some((x) => x.id === id) ? id : undefined);

export default async function CreatePage({ searchParams }: { searchParams: Promise<Search> }) {
    const q = await searchParams;
    const u = one(q.u)?.replace(/^@/, '');
    const vs = one(q.vs)?.replace(/^@/, '');
    const platform = one(q.p) === 'leetcode' ? 'leetcode' : 'github';
    const yearParam = Number(one(q.y));
    const year = Number.isInteger(yearParam) && yearParam >= 2008 && yearParam <= currentYear() ? yearParam : currentYear();

    if (!u) {
        return (
            <>
                <SiteHeader />
                <main id="main" className="mx-auto flex min-h-[calc(100dvh-64px)] max-w-[1240px] flex-col justify-center px-5 py-16 md:px-8">
                    <h1 className="max-w-[16ch] text-4xl font-semibold leading-[1.05] tracking-[-0.035em] md:text-6xl">Whose year are we making?</h1>
                    <p className="mt-4 max-w-[44ch] text-lg text-fg-muted">Enter a GitHub or LeetCode username to open the card studio.</p>
                    <StartForm className="mt-9" />
                </main>
            </>
        );
    }

    const battle = !!vs && vs.toLowerCase() !== u.toLowerCase();
    const template = battle ? 'versus' : pick(TEMPLATES.filter((t) => t.kind === 'recap'), one(q.t));
    const initial = defaultConfig({
        usernames: battle ? [u, vs!] : [u],
        platform,
        year,
        kind: battle ? 'battle' : 'recap',
        template,
        palette: pick(PALETTES, one(q.c)),
        font: pick(FONTS, one(q.f)),
        format: one(q.fmt) === 'story' ? 'story' : 'card',
    });

    return (
        <>
            <SiteHeader />
            <main id="main">
                <h1 className="sr-only">Card studio for {initial.usernames.join(' and ')}</h1>
                <Studio key={`${platform}:${initial.usernames.join(',')}`} initial={initial} />
            </main>
        </>
    );
}
