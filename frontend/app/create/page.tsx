import type { Metadata } from 'next';
import Link from 'next/link';
import { Showcase } from '@/components/landing/Showcase';
import { SiteHeader } from '@/components/site/SiteHeader';
import { StartForm } from '@/components/landing/StartForm';
import { Studio } from '@/components/studio/Studio';
import { FONTS, PALETTES, defaultConfig, resolvePaletteId } from '@/lib/cards/catalog';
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
    const sample = one(q.example) === '1';
    const u = sample ? 'alexdev' : one(q.u)?.replace(/^@/, '');
    const vs = sample ? (one(q.vs) ? 'kaidev' : undefined) : one(q.vs)?.replace(/^@/, '');
    const platform = one(q.p) === 'leetcode' ? 'leetcode' : 'github';
    const yearParam = Number(one(q.y));
    const year = Number.isInteger(yearParam) && yearParam >= 2008 && yearParam <= currentYear() ? yearParam : currentYear();

    if (!u) {
        return (
            <>
                <SiteHeader />
                <main id="main" className="wrap hero">
                    <div className="pitch">
                        <span className="eyebrow">Card studio</span>
                        <h1>
                            Start with
                            <br />
                            your <em>handle.</em>
                        </h1>
                        <p className="mt-4 max-w-[44ch] text-lg text-fg-muted">
                            Enter a GitHub or LeetCode username to open the card studio.
                        </p>
                        <StartForm
                            className="mt-9"
                            query={['t', 'c', 'f', 'fmt']
                                .map((k) => (one(q[k]) ? '&' + k + '=' + encodeURIComponent(one(q[k])!) : ''))
                                .join('')}
                        />
                        <Link
                            className="tool mt-6"
                            href={
                                '/create?example=1' +
                                ['t', 'c', 'f', 'fmt']
                                    .map((k) => (one(q[k]) ? '&' + k + '=' + encodeURIComponent(one(q[k])!) : ''))
                                    .join('')
                            }
                        >
                            Try the studio with sample data →
                        </Link>
                    </div>
                    <Showcase year={currentYear()} />
                </main>
            </>
        );
    }

    const battle = !!vs && vs.toLowerCase() !== u.toLowerCase();
    // The original card designs: Classic for a recap, Versus for a battle. Old links may carry
    // other template ids (t=...); those now open the same card in the requested theme.
    const template = battle ? 'versus' : 'classic';
    const initial = defaultConfig({
        usernames: battle ? [u, vs!] : [u],
        platform,
        year,
        kind: battle ? 'battle' : 'recap',
        template,
        palette: pick(PALETTES, resolvePaletteId(one(q.c))),
        font: pick(FONTS, one(q.f)),
        format: one(q.fmt) === 'story' ? 'story' : 'card',
    });

    return (
        <>
            <SiteHeader />
            <main id="main">
                <h1 className="sr-only">Card studio for {initial.usernames.join(' and ')}</h1>
                <Studio example={sample} key={`${platform}:${initial.usernames.join(',')}`} initial={initial} />
            </main>
        </>
    );
}
