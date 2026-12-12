import type { RecapStats } from '../stats/types';
import type { CardConfig } from './catalog';
import { MONTHS } from '../stats/derive';

export function metrics(s: RecapStats) {
    const options: { key: NonNullable<CardConfig['metric']>; label: string; value: string }[] = [];
    const labels = {
        commits: 'Commits',
        pullRequests: 'Pull requests',
        reviews: 'Reviews',
        stars: 'Stars · top 100',
        solved: 'Solved · all time',
        hard: 'Hard · all time',
    } as const;
    for (const key of Object.keys(labels) as (keyof typeof labels)[]) {
        const h = s.highlights.find((h) => h.key === key);
        if (h) options.push({ key, label: labels[key], value: h.value.toLocaleString('en-US') });
    }
    if (s.currentStreak || s.days.some((day) => day.future))
        options.push({ key: 'current', label: 'Current streak', value: s.currentStreak + 'd' });
    if (s.busiestMonth) options.push({ key: 'month', label: 'Best month', value: MONTHS[s.busiestMonth.month].slice(0, 3) });
    const elapsed = s.days.filter((d) => !d.future).length;
    options.push({
        key: 'consistency',
        label: 'Consistency',
        value: Math.round((100 * s.activeDays) / Math.max(1, elapsed)) + '%',
    });
    return options;
}
