import type { DayCell } from './types';

export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export function todayUTC(now = new Date()): string {
    return now.toISOString().slice(0, 10);
}

export function currentYear(now = new Date()): number {
    return now.getUTCFullYear();
}

// Every calendar day of `year` (UTC), with counts filled from `counts`
export function buildYearDays(year: number, counts: Map<string, number>, now = new Date()): DayCell[] {
    const today = todayUTC(now);
    const days: DayCell[] = [];
    const d = new Date(Date.UTC(year, 0, 1));
    while (d.getUTCFullYear() === year) {
        const date = d.toISOString().slice(0, 10);
        days.push({ date, count: counts.get(date) ?? 0, future: date > today });
        d.setUTCDate(d.getUTCDate() + 1);
    }
    return days;
}

// Longest run of active days in the year, and the run that is still going
// (ends today, or yesterday if today has no activity yet).
export function computeStreaks(days: DayCell[]): { longest: number; current: number } {
    let longest = 0;
    let run = 0;
    for (const day of days) {
        if (day.future) break;
        run = day.count > 0 ? run + 1 : 0;
        if (run > longest) longest = run;
    }

    const past = days.filter((d) => !d.future);
    let i = past.length - 1;
    if (i >= 0 && past[i].count === 0) i--; // today not active yet: count from yesterday
    let current = 0;
    while (i >= 0 && past[i].count > 0) {
        current++;
        i--;
    }
    return { longest, current };
}

export function summarize(days: DayCell[]) {
    const past = days.filter((d) => !d.future);
    const total = past.reduce((sum, d) => sum + d.count, 0);
    const activeDays = past.filter((d) => d.count > 0).length;

    let busiestDay: { date: string; count: number } | null = null;
    for (const d of past) {
        if (d.count > 0 && (!busiestDay || d.count > busiestDay.count)) busiestDay = { date: d.date, count: d.count };
    }

    const monthTotals = new Array(12).fill(0);
    const weekdayTotals = new Array(7).fill(0);
    for (const d of past) {
        const date = new Date(d.date + 'T00:00:00Z');
        monthTotals[date.getUTCMonth()] += d.count;
        weekdayTotals[date.getUTCDay()] += d.count;
    }
    const bestMonth = monthTotals.reduce((best, v, i) => (v > monthTotals[best] ? i : best), 0);
    const busiestMonth = monthTotals[bestMonth] > 0 ? { month: bestMonth, count: monthTotals[bestMonth] } : null;
    const weekendShare = total > 0 ? (weekdayTotals[0] + weekdayTotals[6]) / total : 0;

    return { total, activeDays, busiestDay, busiestMonth, weekdayTotals, weekendShare };
}

// Badge rules, most impressive first. The first one becomes the persona.
export interface BadgeInput {
    total: number;
    activeDays: number;
    longestStreak: number;
    weekendShare: number;
    extra: Record<string, number>;
}

export function computeGitHubBadges(s: BadgeInput, languageCount: number): string[] {
    const b: string[] = [];
    if (s.longestStreak >= 100) b.push('Centurion');
    else if (s.longestStreak >= 30) b.push('Streak Master');
    if (s.total >= 2000) b.push('Git Legend');
    else if (s.total >= 1000) b.push('1k Club');
    if (s.activeDays >= 250) b.push('Daily Driver');
    if ((s.extra.pullRequests ?? 0) >= 100) b.push('PR Machine');
    if ((s.extra.reviews ?? 0) >= 100) b.push('Code Reviewer');
    if ((s.extra.stars ?? 0) >= 1000) b.push('Star Collector');
    if (languageCount >= 4) b.push('Polyglot');
    if (s.weekendShare >= 0.3 && s.total >= 50) b.push('Weekend Warrior');
    if (s.total > 0 && s.total < 100) b.push('Getting Started');
    return b;
}

export function computeLeetCodeBadges(s: BadgeInput): string[] {
    const b: string[] = [];
    const ranking = s.extra.ranking ?? 0;
    if (ranking > 0 && ranking <= 10_000) b.push('Top 10k');
    else if (ranking > 0 && ranking <= 100_000) b.push('Top 100k');
    if ((s.extra.hard ?? 0) >= 100) b.push('Hard Hitter');
    if ((s.extra.solved ?? 0) >= 1000) b.push('Problem Crusher');
    else if ((s.extra.solved ?? 0) >= 500) b.push('Problem Solver');
    if (s.longestStreak >= 30) b.push('Streak Master');
    if (s.activeDays >= 200) b.push('Daily Grinder');
    if (s.weekendShare >= 0.3 && s.total >= 50) b.push('Weekend Warrior');
    return b;
}

export function personaFrom(badges: string[], platform: 'github' | 'leetcode'): string {
    return badges[0] ?? (platform === 'github' ? 'Builder' : 'Problem Solver');
}
