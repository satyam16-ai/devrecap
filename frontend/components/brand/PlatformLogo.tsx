import { GithubLogo } from '@phosphor-icons/react';

// Platform marks shared by the start form and the Spotlight leaderboard.

export function LeetCodeMark({ height = 21 }: { height?: number }) {
    return (
        <svg width={Math.round((height * 18) / 21)} height={height} viewBox="0 0 20 22" aria-hidden>
            <path d="M13 2 3 12Q1 14 4 17L7 20Q10 22 15 17" fill="none" stroke="#ffae39" strokeWidth="3" strokeLinecap="round" />
            <path d="M10 13H19M4 11 8 7Q11 4 15 8" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
    );
}

export const platformName = (platform: string) => (platform === 'leetcode' ? 'LeetCode' : 'GitHub');

export function PlatformLogo({ platform, size = 20 }: { platform: string; size?: number }) {
    return platform === 'leetcode' ? <LeetCodeMark height={size} /> : <GithubLogo weight="fill" size={size} aria-hidden />;
}
