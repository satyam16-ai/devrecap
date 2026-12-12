import 'server-only';
import { getStats } from '@/lib/stats';
import { consistencyScore, rankFor } from './parts';
import { sampleSrcSet, sampleUrl, type SampleId } from './samples';

// Data for the landing page "year replay": a real public profile, replayed day by day,
// ending on the Classic card the same data produces.

export interface ReplayProfile {
    user: string;
    name: string;
    avatar: string;
    year: number;
    offset: number; // weekday of 1 January, 0 = Sunday
    levels: string; // one digit 0-4 per day of the year, so far
    counts: number[];
    total: number;
    activeDays: number;
    longestStreak: number;
    best: { date: string; count: number } | null;
    consistency: number;
    rank: string;
    persona: string;
    card: string;
    cardSet: string;
}

const PEOPLE: { user: string; sample: SampleId }[] = [
    { user: 'torvalds', sample: 'theme-thunder' },
    { user: 'mitchellh', sample: 'theme-iron-tech' },
    { user: 'sindresorhus', sample: 'theme-web-weaver' },
];

// 0-4 by quartiles of the active days, like the contribution graph
function levelsFor(counts: number[]): string {
    const active = counts.filter((c) => c > 0).sort((a, b) => a - b);
    const q = (p: number) => active[Math.min(active.length - 1, Math.floor(active.length * p))] ?? 0;
    const [a, b, c] = [q(0.25), q(0.5), q(0.75)];
    return counts.map((n) => (n <= 0 ? 0 : n <= a ? 1 : n <= b ? 2 : n <= c ? 3 : 4)).join('');
}

export async function replayProfiles(year: number): Promise<ReplayProfile[]> {
    const settled = await Promise.allSettled(
        PEOPLE.map(async ({ user, sample }) => {
            const s = await getStats('github', user, year);
            const days = s.days.filter((d) => !d.future);
            const counts = days.map((d) => d.count);
            const consistency = consistencyScore(s);
            return {
                user: s.username,
                name: s.name || s.username,
                avatar: s.avatarUrl,
                year: s.year,
                offset: new Date(`${s.year}-01-01T00:00:00Z`).getUTCDay(),
                levels: levelsFor(counts),
                counts,
                total: s.total,
                activeDays: s.activeDays,
                longestStreak: s.longestStreak,
                best: s.busiestDay,
                consistency,
                rank: rankFor(consistency),
                persona: s.persona,
                card: sampleUrl(sample, year),
                cardSet: sampleSrcSet(sample, year),
            } satisfies ReplayProfile;
        }),
    );
    return settled.flatMap((r) => (r.status === 'fulfilled' && r.value.counts.length > 20 ? [r.value] : []));
}
