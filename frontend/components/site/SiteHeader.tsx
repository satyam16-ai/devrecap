'use client';

import Link from 'next/link';
import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, CaretDown, List, Receipt, SignOut, X } from '@phosphor-icons/react';
import { Logo } from '@/components/brand/Logo';
import { useAuth } from '@/components/auth/AuthProvider';
import { SignInDialog } from '@/components/auth/SignInDialog';

const LINKS = [
    { href: '/#templates', label: 'Templates' },
    { href: '/leaderboard', label: 'Leaderboard' },
    { href: '/battle', label: 'Battle' },

    { href: '/#pricing', label: 'Pricing' },
    { href: '/purchases', label: 'My cards' },
];

export function SiteHeader() {
    const { user, loading, signOut } = useAuth();
    const [signInOpen, setSignInOpen] = useState(false);
    const [menuOpen, setMenuOpen] = useState(false);
    const [mobileOpen, setMobileOpen] = useState(false);
    const menuRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!menuOpen) return;
        const close = (e: MouseEvent | KeyboardEvent) => {
            if (e instanceof KeyboardEvent ? e.key === 'Escape' : !menuRef.current?.contains(e.target as Node))
                setMenuOpen(false);
        };
        document.addEventListener('mousedown', close);
        document.addEventListener('keydown', close);
        return () => {
            document.removeEventListener('mousedown', close);
            document.removeEventListener('keydown', close);
        };
    }, [menuOpen]);

    return (
        <header className="mast sticky top-0 z-40 border-b border-line/70 bg-ink-950/80 backdrop-blur-xl">
            <div className="mx-auto flex h-16 max-w-[1240px] items-center justify-between gap-6 px-5 lg:px-8">
                <Logo />

                <nav aria-label="Main" className="hidden items-center gap-1 lg:flex">
                    {LINKS.map((l) => (
                        <Link
                            key={l.href}
                            href={l.href}
                            className="rounded-full px-3.5 py-2 text-sm text-fg-muted transition hover:bg-ink-850 hover:text-fg"
                        >
                            {l.label}
                        </Link>
                    ))}
                </nav>

                <div className="flex items-center gap-2">
                    {loading ? (
                        <div className="h-9 w-24 animate-pulse rounded-full bg-ink-850" aria-hidden />
                    ) : user ? (
                        <div ref={menuRef} className="relative">
                            <button
                                type="button"
                                onClick={() => setMenuOpen((v) => !v)}
                                aria-expanded={menuOpen}
                                aria-haspopup="menu"
                                className="flex h-9 items-center gap-2 rounded-full border border-line bg-ink-900 pl-1 pr-3 text-sm transition hover:border-line-strong"
                            >
                                {user.photoURL ? (
                                    <Image src={user.photoURL} alt="" width={28} height={28} className="size-7 rounded-full" />
                                ) : (
                                    <span className="grid size-7 place-items-center rounded-full bg-volt text-xs font-semibold text-volt-ink">
                                        {(user.displayName || user.email || '?').slice(0, 1).toUpperCase()}
                                    </span>
                                )}
                                <span className="hidden max-w-[120px] truncate sm:inline">
                                    {user.displayName?.split(' ')[0] || 'Account'}
                                </span>
                                <CaretDown size={14} className="text-fg-subtle" />
                            </button>
                            {menuOpen ? (
                                <div
                                    role="menu"
                                    className="absolute right-0 top-11 w-52 overflow-hidden rounded-[var(--radius-tile)] border border-line bg-ink-900 p-1.5 shadow-[0_20px_50px_-15px_rgba(0,0,0,0.8)]"
                                >
                                    <p className="truncate px-3 py-2 text-xs text-fg-subtle">{user.email}</p>
                                    <Link role="menuitem" href="/my-bids" className="block px-4 py-3 text-sm">
                                        My bids & alerts
                                    </Link>
                                    <Link
                                        role="menuitem"
                                        href="/purchases"
                                        onClick={() => setMenuOpen(false)}
                                        className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm hover:bg-ink-800"
                                    >
                                        <Receipt size={16} /> My cards
                                    </Link>
                                    <button
                                        role="menuitem"
                                        type="button"
                                        onClick={() => {
                                            setMenuOpen(false);
                                            void signOut();
                                        }}
                                        className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm hover:bg-ink-800"
                                    >
                                        <SignOut size={16} /> Sign out
                                    </button>
                                </div>
                            ) : null}
                        </div>
                    ) : (
                        <button
                            type="button"
                            onClick={() => setSignInOpen(true)}
                            className="h-9 rounded-full border border-line px-4 text-sm font-medium transition hover:border-line-strong hover:bg-ink-850"
                        >
                            Sign in
                        </button>
                    )}

                    <Link className="action compact" href="/create">
                        Create card <ArrowUpRight size={16} weight="bold" />
                    </Link>
                    <button
                        type="button"
                        onClick={() => setMobileOpen((v) => !v)}
                        aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
                        aria-expanded={mobileOpen}
                        className="grid size-9 place-items-center rounded-full border border-line lg:hidden"
                    >
                        {mobileOpen ? <X size={18} /> : <List size={18} />}
                    </button>
                </div>
            </div>

            {mobileOpen ? (
                <nav aria-label="Mobile" className="border-t border-line px-5 py-3 lg:hidden">
                    <Link className="block rounded-lg px-3 py-3 text-volt" href="/my-bids">
                        My bids & alerts
                    </Link>
                    {LINKS.map((l) => (
                        <Link
                            key={l.href}
                            href={l.href}
                            onClick={() => setMobileOpen(false)}
                            className="block rounded-lg px-2 py-3 text-base text-fg-muted hover:text-fg"
                        >
                            {l.label}
                        </Link>
                    ))}
                </nav>
            ) : null}

            <SignInDialog open={signInOpen} onClose={() => setSignInOpen(false)} />
        </header>
    );
}
