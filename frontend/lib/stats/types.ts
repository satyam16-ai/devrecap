export type Platform = 'github' | 'leetcode';

export interface DayCell {
    date: string; // YYYY-MM-DD (UTC)
    count: number;
    future: boolean; // after today: drawn dimmed on the heatmap
}

export interface Highlight {
    key: string;
    label: string;
    value: number;
    format?: 'number' | 'rank';
}

export interface BreakdownItem {
    label: string;
    color: string;
    value: number;
    share: number; // 0..1
}

export interface RecapStats {
    platform: Platform;
    username: string;
    name: string;
    avatarUrl: string;
    bio: string | null;
    year: number;
    availableYears: number[]; // newest first
    total: number;
    totalLabel: string; // "contributions" | "submissions"
    days: DayCell[]; // every day of the year, Jan 1 .. Dec 31
    activeDays: number;
    longestStreak: number;
    currentStreak: number;
    busiestDay: { date: string; count: number } | null;
    busiestMonth: { month: number; count: number } | null; // month 0-11
    weekdayTotals: number[]; // Sun .. Sat
    weekendShare: number; // 0..1
    highlights: Highlight[]; // most important first
    breakdownTitle: string;
    breakdown: BreakdownItem[];
    badges: string[];
    persona: string;
    calendarPrivate?: boolean;
}

export class StatsError extends Error {
    constructor(message: string, public status: number) {
        super(message);
        this.name = 'StatsError';
    }
}
