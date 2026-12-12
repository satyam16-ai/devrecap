import 'server-only';
import { collection, defaultConfig, presetConfig } from './catalog';
import { buildYearDays, computeStreaks, summarize } from '../stats/derive';
import type { RecapStats, Platform } from '../stats/types';
import sharp from 'sharp';

// Illustrative, named sample data. Never used to fulfill a purchase or populate Spotlight.
export async function example(year: number, index = 0, platform: Platform = 'github'): Promise<RecapStats> {
    const gh = platform === 'github';
    const counts = new Map<string, number>();
    let seed = 721 + index;
    for (let i = 0; i < 366; i++) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        const date = new Date(Date.UTC(year, 0, 1 + i));
        counts.set(date.toISOString().slice(0, 10), seed % 5 === 0 ? 0 : 1 + (seed % 19));
    }
    const days = buildYearDays(year, counts, new Date(Date.UTC(year, 11, 31)));
    const summary = summarize(days);
    const shapes = [
        '....bbbbb....',
        '...bbbbbbb...',
        '..bbbbbdbbb..',
        '..bdddddddb..',
        '..bdwwdwwdb..',
        '..ddbbdbbdd..',
        '..ddddddddd..',
        '...ddbbbdd...',
        '....ddddd....',
        '..cccdcdccc..',
        '.ccccccccccc.',
        'ccccccccccccc',
        'ccwcccccccwcc',
    ];
    const colors: Record<string, string> = {
        b: '#171520',
        d: '#ffb180',
        w: '#fffddd',
        c: index ? '#27cd95' : '#7750de',
        '.': index ? '#ffe49a' : '#dcd2ff',
    };
    const vector =
        '<svg width="208" height="208" xmlns="http://www.w3.org/2000/svg">' +
        shapes
            .map((row, y) =>
                [...row].map((k, x) => `<rect width="16" height="16" x="${x * 16}" y="${y * 16}" fill="${colors[k]}"/>`).join(''),
            )
            .join('') +
        '</svg>';
    const avatarUrl = 'data:image/png;base64,' + (await sharp(Buffer.from(vector)).png().toBuffer()).toString('base64');
    return {
        ...summary,
        days,
        username: index ? 'kaidev' : 'alexdev',
        name: index ? 'Kai Morgan' : 'Alex Chen',
        platform,
        year,
        availableYears: [year],
        avatarUrl,
        bio: null,
        longestStreak: computeStreaks(days).longest,
        currentStreak: 0,
        totalLabel: gh ? 'contributions' : 'submissions',
        weekdayTotals: summary.weekdayTotals,
        highlights: gh
            ? [
                  { key: 'commits', label: 'Commits', value: index ? 1102 : 1450 },
                  { key: 'pullRequests', label: 'Pull requests', value: index ? 99 : 148 },
                  { key: 'stars', label: 'Stars', value: index ? 431 : 215 },
              ]
            : [
                  { key: 'solved', label: 'Solved', value: 540 },
                  { key: 'hard', label: 'Hard', value: 104 },
              ],
        breakdownTitle: gh ? 'Top languages' : 'Solved by difficulty',
        breakdown: (gh ? ['TypeScript', 'Python', 'Go'] : ['Easy', 'Medium', 'Hard']).map((label, i) => ({
            label,
            color: ['#7979ef', '#ffa834', '#2ad5ce'][i],
            share: [0.52, 0.35, 0.13][i],
            value: [52, 35, 13][i],
        })),
        badges: ['Daily Driver', '1k Club'],
        persona: gh ? '1k Club' : 'Problem Solver',
    };
}
export async function showcase(id: string, year: number) {
    const t = collection.find((t) => t.id === id);
    if (!t) throw Error('Unknown edition');
    const platform = ['tiles', 'cli', 'arcade'].includes(id) ? 'leetcode' : 'github';
    const stats = await Promise.all((t.kind === 'battle' ? [0, 1] : [0]).map((i) => example(year, i, platform)));
    return {
        config: defaultConfig({ usernames: stats.map((s) => s.username), platform, year, ...presetConfig(t) }),
        inputs: { stats, bgImage: null },
    };
}
