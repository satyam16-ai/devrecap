import { afterEach, expect, it, vi } from 'vitest';
import { fetchGitHubUser } from '@/lib/stats/github';
import { fetchLeetCodeUser } from '@/lib/stats/leetcode';
afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});
it('reports failed upstream requests without making a card', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.stubEnv('GITHUB_TOKEN', 'test');
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    await expect(fetchGitHubUser('a', 2025)).rejects.toMatchObject({ status: 503 });
    await expect(fetchLeetCodeUser('a', 2025)).rejects.toMatchObject({ status: 503 });
});
it('detects a hidden LeetCode calendar and falls back to rolling activity', async () => {
    const matchedUser = { username: 'test', submissionCalendar: '{}' };
    vi.stubGlobal(
        'fetch',
        vi.fn().mockImplementation(async () => Response.json({ data: { matchedUser } })),
    );
    await expect(fetchLeetCodeUser('test', 2025)).resolves.toEqual({ user: matchedUser, calendarPrivate: true });
});
