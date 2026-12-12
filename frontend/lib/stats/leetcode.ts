import { buildYearDays, computeLeetCodeBadges, computeStreaks, currentYear, personaFrom, summarize } from './derive';
import { StatsError, type RecapStats } from './types';

const LEETCODE_GRAPHQL_URL = 'https://leetcode.com/graphql';
export const LEETCODE_USERNAME = /^[a-zA-Z0-9_-]{1,40}$/;

const FIELDS = `
  username
  profile { realName userAvatar ranking aboutMe }
  submitStatsGlobal { acSubmissionNum { difficulty count } }
  submissionCalendar`;

const QUERY_WITH_YEAR = `query($u: String!, $y: Int) { matchedUser(username: $u) { ${FIELDS}
  userCalendar(year: $y) { activeYears submissionCalendar } } }`;
const QUERY_ROLLING = `query($u: String!) { matchedUser(username: $u) { ${FIELDS} } }`;

interface LeetCodeUser {
    username: string;
    profile: { realName: string | null; userAvatar: string | null; ranking: number | null; aboutMe: string | null };
    submitStatsGlobal: { acSubmissionNum: { difficulty: string; count: number }[] };
    submissionCalendar: string;
    userCalendar?: { activeYears: number[]; submissionCalendar: string } | null;
}

async function query(body: object): Promise<{ data?: { matchedUser: LeetCodeUser | null }; errors?: { message: string }[] }> {
    let response: Response;
    try {
        response = await fetch(LEETCODE_GRAPHQL_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Referer: 'https://leetcode.com', 'User-Agent': 'Mozilla/5.0 devrecap' },
            body: JSON.stringify(body),
            signal: AbortSignal.timeout(15_000),
            cache: 'no-store',
        });
    } catch (e) {
        console.error('LeetCode request failed:', e);
        throw new StatsError('LeetCode is taking too long to respond. Please try again.', 503);
    }
    if (response.status === 429) throw new StatsError('LeetCode is rate limiting us. Please try again in a few minutes.', 429);
    if (!response.ok) {
        console.error('LeetCode error', response.status);
        throw new StatsError("We can't reach LeetCode right now. Please try again soon.", 503);
    }
    return response.json();
}

export async function fetchLeetCodeUser(username: string, year: number): Promise<{ user: LeetCodeUser; calendarPrivate: boolean }> {
    const withYear = await query({ query: QUERY_WITH_YEAR, variables: { u: username, y: year } });
    if (withYear.data?.matchedUser === null) {
        throw new StatsError(`No LeetCode user named "${username}". Check the spelling and try again.`, 404);
    }
    if (withYear.data?.matchedUser?.userCalendar) {
        return { user: withYear.data.matchedUser, calendarPrivate: false };
    }

    // The yearly calendar is private for some users: fall back to the public rolling 12 months
    const rolling = await query({ query: QUERY_ROLLING, variables: { u: username } });
    const user = rolling.data?.matchedUser;
    if (!user) throw new StatsError(`No LeetCode user named "${username}". Check the spelling and try again.`, 404);
    return { user, calendarPrivate: true };
}

// Validated with the dataviz palette checker against dark card surfaces (direct labels always shown)
const DIFFICULTY_COLORS: Record<string, string> = { Easy: '#1FA27A', Medium: '#C4860F', Hard: '#E0464F' };

export function processLeetCode(user: LeetCodeUser, year: number, calendarPrivate: boolean, now = new Date()): RecapStats {
    const raw = calendarPrivate ? user.submissionCalendar : user.userCalendar?.submissionCalendar;
    let calendar: Record<string, number> = {};
    try {
        calendar = JSON.parse(raw || '{}');
    } catch {
        calendar = {};
    }

    const counts = new Map<string, number>();
    for (const [ts, count] of Object.entries(calendar)) {
        const date = new Date(Number(ts) * 1000).toISOString().slice(0, 10);
        if (date.startsWith(`${year}-`)) counts.set(date, (counts.get(date) ?? 0) + Number(count));
    }

    const days = buildYearDays(year, counts, now);
    const { longest, current } = computeStreaks(days);
    const summary = summarize(days);

    const solvedBy = (d: string) => user.submitStatsGlobal.acSubmissionNum.find((s) => s.difficulty === d)?.count ?? 0;
    const solved = solvedBy('All');
    const easy = solvedBy('Easy');
    const medium = solvedBy('Medium');
    const hard = solvedBy('Hard');
    const ranking = user.profile.ranking ?? 0;

    const breakdown = (['Easy', 'Medium', 'Hard'] as const).map((label) => {
        const value = solvedBy(label);
        return { label, color: DIFFICULTY_COLORS[label], value, share: solved ? value / solved : 0 };
    });

    const extra = { solved, easy, medium, hard, ranking };
    const badges = computeLeetCodeBadges({
        total: summary.total,
        activeDays: summary.activeDays,
        longestStreak: longest,
        weekendShare: summary.weekendShare,
        extra,
    });

    const years = calendarPrivate
        ? [currentYear(now)]
        : [...new Set([...(user.userCalendar?.activeYears ?? []), currentYear(now)])].sort((a, b) => b - a);

    return {
        platform: 'leetcode',
        username: user.username,
        name: user.profile.realName?.trim() || user.username,
        avatarUrl: user.profile.userAvatar || 'https://assets.leetcode.com/users/default_avatar.jpg',
        bio: user.profile.aboutMe?.trim() || null,
        year,
        availableYears: years,
        total: summary.total,
        totalLabel: 'submissions',
        days,
        activeDays: summary.activeDays,
        longestStreak: longest,
        currentStreak: year === currentYear(now) ? current : 0,
        busiestDay: summary.busiestDay,
        busiestMonth: summary.busiestMonth,
        weekdayTotals: summary.weekdayTotals,
        weekendShare: summary.weekendShare,
        highlights: [
            { key: 'solved', label: 'Problems solved', value: solved },
            { key: 'hard', label: 'Hard solved', value: hard },
            { key: 'medium', label: 'Medium solved', value: medium },
            { key: 'easy', label: 'Easy solved', value: easy },
            { key: 'ranking', label: 'Global rank', value: ranking, format: 'rank' },
        ],
        breakdownTitle: 'Solved by difficulty',
        breakdown,
        badges,
        persona: personaFrom(badges, 'leetcode'),
        calendarPrivate,
    };
}
