'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ArrowRight, GithubLogo, CheckCircle } from '@phosphor-icons/react';
import { normalizeUsername } from '@/lib/cards/urls';
import { LeetCodeMark } from '@/components/brand/PlatformLogo';
export function StartForm({ className = '', query = '' }: { className?: string; query?: string }) {
    const router = useRouter();
    const [platform, setPlatform] = useState<'github' | 'leetcode'>('github');
    const [value, setValue] = useState('');
    const [error, setError] = useState('');
    const [pending, setPending] = useState(false);
    return (
        <form
            className={'start ' + className}
            onSubmit={(e) => {
                e.preventDefault();
                const username = normalizeUsername(value, platform);
                if (
                    !(platform === 'github' ? /^[a-z0-9](?:[a-z0-9]|-(?=[a-z0-9])){0,38}$/i : /^[a-z0-9_-]{1,40}$/i).test(
                        username,
                    )
                )
                    return setError(
                        'Enter a valid ' + (platform === 'github' ? 'GitHub' : 'LeetCode') + ' username or profile URL.',
                    );
                setPending(true);
                router.push('/create?u=' + encodeURIComponent(username) + '&p=' + platform + query);
            }}
        >
            <div className="platforms">
                {(['github', 'leetcode'] as const).map((p) => (
                    <button
                        type="button"
                        key={p}
                        aria-pressed={p === platform}
                        onClick={() => {
                            setPlatform(p);
                            setError('');
                        }}
                    >
                        {p === 'github' ? (
                            <>
                                <GithubLogo weight="fill" size={21} />
                                GitHub
                            </>
                        ) : (
                            <>
                                <LeetCodeMark />
                                LeetCode
                            </>
                        )}
                    </button>
                ))}
            </div>
            <div className="lookup">
                <span>@</span>
                <input
                    name="username"
                    autoCapitalize="none"
                    autoComplete="off"
                    spellCheck={false}
                    aria-label={platform + ' username'}
                    placeholder="Enter username"
                    value={value}
                    onChange={(e) => {
                        const v = e.target.value;
                        setValue(v);
                        setError('');
                        if (/github\.com\//i.test(v)) setPlatform('github');
                        if (/leetcode\.com\//i.test(v)) setPlatform('leetcode');
                    }}
                />
                <button className="action" disabled={pending}>
                    {pending ? 'Opening…' : 'Create card'} <ArrowRight weight="bold" size={18} />
                </button>
            </div>
            {error ? (
                <p className="text-danger mt-3" role="alert">
                    {error}
                </p>
            ) : (
                <p className="assure">
                    <CheckCircle weight="fill" size={16} /> Free preview <i /> No sign-in required
                </p>
            )}
        </form>
    );
}
