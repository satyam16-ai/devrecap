'use client';

import { useId, useState } from 'react';
import { useRouter } from 'next/navigation';
import clsx from 'clsx';
import { ArrowRight, Code, GithubLogo } from '@phosphor-icons/react';
import { normalizeUsername } from '@/lib/cards/urls';

type Platform = 'github' | 'leetcode';

const PATTERNS: Record<Platform, RegExp> = {
    github: /^[a-zA-Z0-9](?:[a-zA-Z0-9]|-(?=[a-zA-Z0-9])){0,38}$/,
    leetcode: /^[a-zA-Z0-9_-]{1,40}$/,
};

export function StartForm({ className }: { className?: string }) {
    const router = useRouter();
    const id = useId();
    const [platform, setPlatform] = useState<Platform>('github');
    const [value, setValue] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [pending, setPending] = useState(false);

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        const username = normalizeUsername(value, platform);
        if (!username) return setError('Enter a username to start.');
        if (!PATTERNS[platform].test(username)) {
            return setError(platform === 'github' ? "That doesn't look like a GitHub username." : "That doesn't look like a LeetCode username.");
        }
        setError(null);
        setPending(true);
        router.push(`/create?u=${encodeURIComponent(username)}&p=${platform}`);
    };

    return (
        <form onSubmit={submit} noValidate className={clsx('w-full max-w-[520px]', className)}>
            <div role="radiogroup" aria-label="Platform" className="mb-4 inline-flex rounded-full border border-line bg-ink-900 p-1">
                {(['github', 'leetcode'] as const).map((p) => (
                    <button
                        key={p}
                        type="button"
                        role="radio"
                        aria-checked={platform === p}
                        onClick={() => setPlatform(p)}
                        className={clsx(
                            'flex h-9 items-center gap-2 rounded-full px-4 text-sm font-medium transition',
                            platform === p ? 'bg-fg text-ink-950' : 'text-fg-muted hover:text-fg',
                        )}
                    >
                        {p === 'github' ? <GithubLogo size={16} weight="bold" /> : <Code size={16} weight="bold" />}
                        {p === 'github' ? 'GitHub' : 'LeetCode'}
                    </button>
                ))}
            </div>

            <label htmlFor={id} className="mb-2 block text-sm text-fg-muted">
                {platform === 'github' ? 'GitHub username' : 'LeetCode username'}
            </label>
            <div className="flex flex-col gap-2.5 sm:flex-row">
                <input
                    id={id}
                    name="username"
                    value={value}
                    onChange={(e) => {
                        setValue(e.target.value);
                        if (error) setError(null);
                    }}
                    autoComplete="off"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    placeholder={platform === 'github' ? 'torvalds' : 'lee215'}
                    aria-invalid={!!error}
                    aria-describedby={error ? `${id}-err` : undefined}
                    className="h-13 w-full min-w-0 shrink-0 rounded-full sm:flex-1 border border-line-strong bg-ink-900 px-5 font-mono text-[15px] text-fg placeholder:text-fg-subtle transition focus:border-volt focus:outline-none focus:ring-4 focus:ring-volt/15 aria-invalid:border-danger"
                />
                <button
                    type="submit"
                    disabled={pending}
                    className="group flex h-13 shrink-0 items-center justify-center gap-2 rounded-full bg-volt px-6 font-semibold text-volt-ink transition hover:bg-[#e0ff6e] active:scale-[0.98] disabled:opacity-70"
                >
                    {pending ? 'Loading…' : 'Make my card'}
                    <ArrowRight size={18} weight="bold" className="transition-transform group-hover:translate-x-0.5" />
                </button>
            </div>
            {error ? (
                <p id={`${id}-err`} role="alert" className="mt-2.5 pl-5 text-sm text-danger">
                    {error}
                </p>
            ) : null}
        </form>
    );
}
