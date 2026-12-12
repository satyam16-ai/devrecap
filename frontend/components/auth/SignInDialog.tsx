'use client';

import { useEffect, useRef, useState } from 'react';
import { GithubLogo, GoogleLogo, X } from '@phosphor-icons/react';
import { useAuth } from './AuthProvider';
import { LogoMark } from '@/components/brand/Logo';

interface Props {
    open: boolean;
    onClose: () => void;
    onSignedIn?: () => void;
    reason?: string;
}

export function SignInDialog({ open, onClose, onSignedIn, reason }: Props) {
    const ref = useRef<HTMLDialogElement>(null);
    const { signInWithGoogle, signInWithGithub, available } = useAuth();
    const [busy, setBusy] = useState<'google' | 'github' | null>(null);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        const el = ref.current;
        if (!el) return;
        if (open && !el.open) {
            setError(null);
            el.showModal();
        } else if (!open && el.open) {
            el.close();
        }
    }, [open]);

    const run = async (provider: 'google' | 'github') => {
        setBusy(provider);
        setError(null);
        try {
            await (provider === 'google' ? signInWithGoogle() : signInWithGithub());
            onSignedIn?.();
            onClose();
        } catch (err) {
            const code = (err as { code?: string }).code ?? '';
            if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
                // user closed the popup; nothing to report
            } else if (code === 'auth/account-exists-with-different-credential') {
                setError('This email already uses the other sign-in option. Try that one.');
            } else if (code === 'auth/popup-blocked') {
                setError('Your browser blocked the sign-in popup. Allow popups for this site and try again.');
            } else {
                setError((err as Error).message || 'Sign-in failed. Please try again.');
            }
        } finally {
            setBusy(null);
        }
    };

    return (
        <dialog
            ref={ref}
            onClose={onClose}
            onClick={(e) => e.target === ref.current && onClose()}
            aria-labelledby="signin-title"
            className="m-auto w-[min(92vw,400px)] overscroll-contain rounded-[var(--radius-surface)] border border-line bg-ink-900 p-0 text-fg shadow-[0_30px_80px_-20px_rgba(0,0,0,0.7)] backdrop:bg-ink-950/70 backdrop:backdrop-blur-sm"
        >
            <div className="relative p-7">
                <button
                    type="button"
                    onClick={onClose}
                    aria-label="Close"
                    className="absolute right-4 top-4 grid size-9 place-items-center rounded-full text-fg-muted transition hover:bg-ink-800 hover:text-fg"
                >
                    <X size={18} />
                </button>
                <div className="eyebrow"><LogoMark className="size-7"/> DevRecap</div>
                <h2 id="signin-title" className="mt-5 text-xl font-semibold tracking-tight">
                    Your DevRecap library
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-fg-muted">
                    {reason ?? 'Your purchases stay linked to your account, so you can download them again any time.'}
                </p>

                <div className="mt-6 flex flex-col gap-2.5">
                    <button
                        type="button"
                        disabled={!!busy || !available}
                        onClick={() => run('google')}
                        className="flex h-12 items-center justify-center gap-2.5 rounded-full bg-volt font-medium text-ink-950 transition hover:bg-white active:scale-[0.98] disabled:opacity-60"
                    >
                        <GoogleLogo size={18} weight="bold" />
                        {busy === 'google' ? 'Opening Google…' : 'Continue with Google'}
                    </button>
                    <button
                        type="button"
                        disabled={!!busy || !available}
                        onClick={() => run('github')}
                        className="flex h-12 items-center justify-center gap-2.5 rounded-full border border-line-strong bg-ink-850 font-medium text-fg transition hover:bg-ink-800 active:scale-[0.98] disabled:opacity-60"
                    >
                        <GithubLogo size={18} weight="bold" />
                        {busy === 'github' ? 'Opening GitHub…' : 'Continue with GitHub'}
                    </button>
                </div>

                {!available ? (
                    <p role="alert" className="mt-4 text-sm text-danger">
                        Sign-in isn&apos;t configured on this server yet.
                    </p>
                ) : null}
                {error ? (
                    <p role="alert" className="mt-4 text-sm text-danger">
                        {error}
                    </p>
                ) : null}
            </div>
        </dialog>
    );
}
