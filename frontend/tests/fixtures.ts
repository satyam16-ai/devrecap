import { buildYearDays, computeStreaks, summarize } from '@/lib/stats/derive';
import type { RecapStats } from '@/lib/stats/types';

// Deterministic stats for a user in a past year (no network)
export function fixtureStats(username: string, year = 2025, scale = 1): RecapStats {
    const counts = new Map<string, number>();
    const d = new Date(Date.UTC(year, 0, 1));
    let i = 0;
    while (d.getUTCFullYear() === year) {
        const v = (i * 7 + username.length * 3) % 11;
        if (v > 3) counts.set(d.toISOString().slice(0, 10), Math.round((v - 3) * scale));
        d.setUTCDate(d.getUTCDate() + 1);
        i++;
    }
    const days = buildYearDays(year, counts, new Date(Date.UTC(year + 1, 0, 2)));
    const { longest, current } = computeStreaks(days);
    const sum = summarize(days);
    return {
        platform: 'github',
        username,
        name: `Test ${username}`,
        avatarUrl: '',
        bio: null,
        year,
        availableYears: [year],
        ...sum,
        totalLabel: 'contributions',
        days,
        longestStreak: longest,
        currentStreak: current,
        highlights: [
            { key: 'commits', label: 'Commits', value: 420 },
            { key: 'pullRequests', label: 'Pull requests', value: 37 },
            { key: 'stars', label: 'Stars earned', value: 12 },
        ],
        breakdownTitle: 'Top languages',
        breakdown: [
            { label: 'TypeScript', color: '#3178c6', value: 6, share: 0.6 },
            { label: 'Go', color: '#00ADD8', value: 4, share: 0.4 },
        ],
        badges: ['Polyglot'],
        persona: 'Polyglot',
    };
}
