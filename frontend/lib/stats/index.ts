import { TTLCache } from '@/lib/cache';
import { currentYear } from './derive';
import { fetchGitHubUser, GITHUB_USERNAME, processGitHub } from './github';
import { fetchLeetCodeUser, LEETCODE_USERNAME, processLeetCode } from './leetcode';
import { StatsError, type Platform, type RecapStats } from './types';

export * from './types';

const cache = new TTLCache<RecapStats>(1000, 6 * 60 * 60 * 1000); // 6 hours

export function isValidUsername(platform: Platform, username: string): boolean {
    return (platform === 'github' ? GITHUB_USERNAME : LEETCODE_USERNAME).test(username);
}

// Server-side source of truth for every card. Cached per platform/user/year.
export async function getStats(platform: Platform, rawUsername: string, year = currentYear()): Promise<RecapStats> {
    const username = rawUsername.trim().replace(/^@/, '');
    if (!isValidUsername(platform, username)) {
        throw new StatsError('That doesn\'t look like a valid username.', 400);
    }
    if (!Number.isInteger(year) || year < 2008 || year > currentYear()) {
        throw new StatsError('Pick a year between 2008 and this year.', 400);
    }

    const key = `${platform}:${username.toLowerCase()}:${year}`;
    return cache.getOrLoad(key, async () => {
        if (platform === 'github') {
            return processGitHub(await fetchGitHubUser(username, year), year);
        }
        const { user, calendarPrivate } = await fetchLeetCodeUser(username, year);
        return processLeetCode(user, year, calendarPrivate);
    });
}
