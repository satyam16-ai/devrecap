import type { RecapStats } from '../stats/types';
interface Round {
    label: string;
    a: number;
    b: number;
    lowerWins?: boolean;
    format?: (n: number) => string;
}
export function battleRounds(a: RecapStats, b: RecapStats, legacy = true): Round[] {
    const extra = (label: string, key: string) => ({
        label,
        a: a.highlights.find((h) => h.key === key)?.value ?? 0,
        b: b.highlights.find((h) => h.key === key)?.value ?? 0,
    });
    return [
        { label: a.platform === 'github' ? 'Contributions' : 'Submissions', a: a.total, b: b.total },
        { label: 'Active days', a: a.activeDays, b: b.activeDays },
        { label: 'Longest streak', a: a.longestStreak, b: b.longestStreak, format: (n) => n.toLocaleString('en-US') + 'd' },
        { label: 'Best day', a: a.busiestDay?.count ?? 0, b: b.busiestDay?.count ?? 0 },
        ...(a.platform === 'leetcode'
            ? [
                  extra(legacy ? 'Problems solved' : 'Solved · lifetime', 'solved'),
                  extra(legacy ? 'Hard solved' : 'Hard · lifetime', 'hard'),
              ]
            : [extra('Pull requests', 'pullRequests'), extra(legacy ? 'Stars earned' : 'Stars · top 100', 'stars')]),
    ];
}
export function battleScore(rounds: Round[]): [number, number] {
    let a = 0,
        b = 0;
    for (const r of rounds) {
        if (r.a > r.b) a++;
        if (r.a < r.b) b++;
    }
    return [a, b];
}
