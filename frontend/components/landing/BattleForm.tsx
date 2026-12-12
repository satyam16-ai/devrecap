'use client';

import { useId, useState } from 'react';
import { useRouter } from 'next/navigation';
import clsx from 'clsx';
import { Code, GithubLogo, Sword } from '@phosphor-icons/react';
import { normalizeUsername } from '@/lib/cards/urls';

type Platform = 'github' | 'leetcode';
const PATTERNS: Record<Platform, RegExp> = {
    github: /^[a-zA-Z0-9](?:[a-zA-Z0-9]|-(?=[a-zA-Z0-9])){0,38}$/,
    leetcode: /^[a-zA-Z0-9_-]{1,40}$/,
};

export function BattleForm() {
    const router = useRouter();
    const id = useId();
    const [platform, setPlatform] = useState<Platform>('github');
    const [a, setA] = useState('');
    const [b, setB] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [pending, setPending] = useState(false);

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        const ua = normalizeUsername(a, platform);
        const ub = normalizeUsername(b, platform);
        if (!ua || !ub) return setError('Enter both usernames.');
        if (!PATTERNS[platform].test(ua) || !PATTERNS[platform].test(ub)) return setError('One of those does not look like a valid username.');
        if (ua.toLowerCase() === ub.toLowerCase()) return setError('Pick two different developers.');
        setError(null);
        setPending(true);
        router.push(`/create?u=${encodeURIComponent(ua)}&vs=${encodeURIComponent(ub)}&p=${platform}`);
    };

    const input = (value: string, set: (v: string) => void, label: string, inputId: string, placeholder: string) => (
        <div className="flex-1">
            <label htmlFor={inputId} className="mb-2 block text-sm text-fg-muted">
                {label}
            </label>
            <input
                id={inputId}
                value={value}
                onChange={(e) => {
                    set(e.target.value);
                    if (error) setError(null);
                }}
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                placeholder={placeholder}
                aria-invalid={!!error}
                className="h-13 w-full rounded-full border border-line-strong bg-ink-900 px-5 font-mono text-[15px] text-fg placeholder:text-fg-subtle transition focus:border-volt focus:outline-none focus:ring-4 focus:ring-volt/15"
            />
        </div>
    );

    return (
        <form onSubmit={submit} noValidate className="w-full max-w-[560px]">
            <div role="radiogroup" aria-label="Platform" className="mb-5 inline-flex rounded-full border border-line bg-ink-900 p-1">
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
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
                {input(a, setA, 'You', `${id}-a`, platform === 'github' ? 'your-username' : 'your_handle')}
                <span className="hidden pb-3.5 font-mono text-sm text-fg-subtle sm:block" aria-hidden>
                    vs
                </span>
                {input(b, setB, 'Opponent', `${id}-b`, platform === 'github' ? 'their-username' : 'their_handle')}
            </div>
            {error ? (
                <p role="alert" className="mt-3 pl-5 text-sm text-danger">
                    {error}
                </p>
            ) : null}
            <button
                type="submit"
                disabled={pending}
                className="mt-6 flex h-13 items-center gap-2 rounded-full bg-volt px-7 font-semibold text-volt-ink transition hover:bg-[#e0ff6e] active:scale-[0.98] disabled:opacity-70"
            >
                <Sword size={18} weight="bold" />
                {pending ? 'Loading…' : 'Start the battle'}
            </button>
        </form>
    );
}
