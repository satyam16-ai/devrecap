import { buildYearDays, computeGitHubBadges, computeStreaks, currentYear, personaFrom, summarize } from './derive';
import { StatsError, type RecapStats } from './types';

const GITHUB_GRAPHQL_URL = 'https://api.github.com/graphql';
export const GITHUB_USERNAME = /^[a-zA-Z0-9](?:[a-zA-Z0-9]|-(?=[a-zA-Z0-9])){0,38}$/;

// GITHUB_TOKEN from the environment, with whitespace and surrounding quotes removed
export function getGitHubToken(): string {
    let token = (process.env.GITHUB_TOKEN || '').trim();
    if ((token.startsWith('"') && token.endsWith('"')) || (token.startsWith("'") && token.endsWith("'"))) {
        token = token.slice(1, -1).trim();
    }
    return token;
}

const QUERY = `
query($login: String!, $from: DateTime!, $to: DateTime!) {
  user(login: $login) {
    name login bio createdAt
    avatarUrl(size: 256)
    followers { totalCount }
    contributionsCollection(from: $from, to: $to) {
      totalCommitContributions
      totalIssueContributions
      totalPullRequestContributions
      totalPullRequestReviewContributions
      totalRepositoriesWithContributedCommits
      contributionYears
      contributionCalendar {
        totalContributions
        weeks { contributionDays { date contributionCount } }
      }
      commitContributionsByRepository(maxRepositories: 25) {
        repository { primaryLanguage { name color } }
        contributions { totalCount }
      }
    }
    repositories(first: 100, ownerAffiliations: OWNER, isFork: false, orderBy: {field: STARGAZERS, direction: DESC}) {
      nodes { stargazerCount primaryLanguage { name color } }
    }
  }
}`;

interface GitHubUser {
    name: string | null;
    login: string;
    bio: string | null;
    createdAt: string;
    avatarUrl: string;
    followers: { totalCount: number };
    contributionsCollection: {
        totalCommitContributions: number;
        totalIssueContributions: number;
        totalPullRequestContributions: number;
        totalPullRequestReviewContributions: number;
        totalRepositoriesWithContributedCommits: number;
        contributionYears: number[];
        contributionCalendar: {
            totalContributions: number;
            weeks: { contributionDays: { date: string; contributionCount: number }[] }[];
        };
        commitContributionsByRepository: {
            repository: { primaryLanguage: { name: string; color: string | null } | null };
            contributions: { totalCount: number };
        }[];
    };
    repositories: { nodes: { stargazerCount: number; primaryLanguage: { name: string; color: string | null } | null }[] };
}

export async function fetchGitHubUser(login: string, year: number): Promise<GitHubUser> {
    const token = getGitHubToken();
    if (!token) {
        console.error('GITHUB_TOKEN is not set');
        throw new StatsError("We can't reach GitHub right now. Please try again soon.", 503);
    }

    let response: Response;
    try {
        response = await fetch(GITHUB_GRAPHQL_URL, {
            method: 'POST',
            headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'User-Agent': 'devrecap' },
            body: JSON.stringify({
                query: QUERY,
                variables: { login, from: `${year}-01-01T00:00:00Z`, to: `${year}-12-31T23:59:59Z` },
            }),
            signal: AbortSignal.timeout(15_000),
            cache: 'no-store',
        });
    } catch (e) {
        console.error('GitHub request failed:', e);
        throw new StatsError('GitHub is taking too long to respond. Please try again.', 503);
    }

    if (response.status === 401) {
        console.error('GITHUB_TOKEN was rejected by GitHub (401). Create a new token.');
        throw new StatsError("We can't reach GitHub right now. Please try again soon.", 503);
    }
    if (response.status === 403 || response.status === 429) {
        throw new StatsError('GitHub is rate limiting us. Please try again in a few minutes.', 429);
    }
    if (!response.ok) {
        console.error('GitHub error', response.status, await response.text().catch(() => ''));
        throw new StatsError("We can't reach GitHub right now. Please try again soon.", 503);
    }

    const body = await response.json();
    const user: GitHubUser | null = body?.data?.user ?? null;
    if (!user) {
        const notFound = (body?.errors ?? []).some((e: { type?: string }) => e.type === 'NOT_FOUND');
        if (notFound || !body?.errors) {
            throw new StatsError(`No GitHub user named "${login}". Check the spelling and try again.`, 404);
        }
        console.error('GitHub GraphQL errors:', JSON.stringify(body.errors));
        throw new StatsError("We can't reach GitHub right now. Please try again soon.", 503);
    }
    return user;
}

export function processGitHub(user: GitHubUser, year: number, now = new Date()): RecapStats {
    const c = user.contributionsCollection;

    const counts = new Map<string, number>();
    for (const week of c.contributionCalendar.weeks) {
        for (const day of week.contributionDays) counts.set(day.date, day.contributionCount);
    }
    const days = buildYearDays(year, counts, now);
    const { longest, current } = computeStreaks(days);
    const summary = summarize(days);

    // Languages for this year: weight each repo's primary language by commits made in it
    const langs = new Map<string, { color: string; value: number }>();
    for (const r of c.commitContributionsByRepository) {
        const lang = r.repository.primaryLanguage;
        if (!lang) continue;
        const prev = langs.get(lang.name);
        langs.set(lang.name, { color: lang.color ?? '#8B8B92', value: (prev?.value ?? 0) + r.contributions.totalCount });
    }
    // No commits with a language this year: fall back to owned repos
    if (langs.size === 0) {
        for (const repo of user.repositories.nodes) {
            const lang = repo.primaryLanguage;
            if (!lang) continue;
            const prev = langs.get(lang.name);
            langs.set(lang.name, { color: lang.color ?? '#8B8B92', value: (prev?.value ?? 0) + 1 });
        }
    }
    const langTotal = [...langs.values()].reduce((s, l) => s + l.value, 0);
    const breakdown = [...langs.entries()]
        .sort((a, b) => b[1].value - a[1].value)
        .slice(0, 5)
        .map(([label, l]) => ({ label, color: l.color, value: l.value, share: langTotal ? l.value / langTotal : 0 }));

    const stars = user.repositories.nodes.reduce((s, r) => s + r.stargazerCount, 0);
    const extra = {
        commits: c.totalCommitContributions,
        pullRequests: c.totalPullRequestContributions,
        reviews: c.totalPullRequestReviewContributions,
        issues: c.totalIssueContributions,
        repos: c.totalRepositoriesWithContributedCommits,
        stars,
    };

    const total = c.contributionCalendar.totalContributions;
    const badges = computeGitHubBadges(
        { total, activeDays: summary.activeDays, longestStreak: longest, weekendShare: summary.weekendShare, extra },
        langs.size
    );

    const years = [...new Set([...(c.contributionYears ?? []), currentYear(now)])]
        .filter((y) => y <= currentYear(now))
        .sort((a, b) => b - a);

    return {
        platform: 'github',
        username: user.login,
        name: user.name?.trim() || user.login,
        avatarUrl: user.avatarUrl,
        bio: user.bio?.trim() || null,
        year,
        availableYears: years,
        total,
        totalLabel: 'contributions',
        days,
        activeDays: summary.activeDays,
        longestStreak: longest,
        currentStreak: year === currentYear(now) ? current : 0,
        busiestDay: summary.busiestDay,
        busiestMonth: summary.busiestMonth,
        weekdayTotals: summary.weekdayTotals,
        weekendShare: summary.weekendShare,
        highlights: [
            { key: 'commits', label: 'Commits', value: extra.commits },
            { key: 'pullRequests', label: 'Pull requests', value: extra.pullRequests },
            { key: 'reviews', label: 'Reviews', value: extra.reviews },
            { key: 'issues', label: 'Issues', value: extra.issues },
            { key: 'repos', label: 'Repos contributed', value: extra.repos },
            { key: 'stars', label: 'Stars earned', value: extra.stars },
            { key: 'followers', label: 'Followers', value: user.followers.totalCount },
        ],
        breakdownTitle: 'Top languages',
        breakdown,
        badges,
        persona: personaFrom(badges, 'github'),
    };
}
