import Link from 'next/link';
import { Logo } from '@/components/brand/Logo';
import { GITHUB_REPO_URL, SUPPORT_EMAIL } from '@/lib/site';

const GROUPS = [
    {
        title: 'Product',
        links: [
            { href: '/create', label: 'Make a card' },
            { href: '/leaderboard', label: 'Spotlight' },
            { href: '/my-bids', label: 'My bids & alerts' },
            { href: '/battle', label: 'Battle mode' },
            { href: '/#hall-of-fame', label: 'Hall of Fame' },
            { href: '/purchases', label: 'My cards' },
        ],
    },
    {
        title: 'Help',
        links: [
            { href: '/contact', label: 'Contact' },
            { href: '/refund', label: 'Refunds' },
            { href: '/shipping', label: 'Delivery' },
        ],
    },
    {
        title: 'Legal',
        links: [
            { href: '/terms', label: 'Terms' },
            { href: '/privacy-policy', label: 'Privacy' },
        ],
    },
];

export function SiteFooter() {
    return (
        <footer className="foot border-t border-line">
            <div className="mx-auto grid max-w-[1240px] gap-12 px-5 py-14 md:grid-cols-[1.4fr_repeat(3,1fr)] md:px-8">
                <div className="max-w-xs">
                    <Logo />
                    <p className="mt-4 text-sm leading-relaxed text-fg-muted">
                        Your GitHub or LeetCode year, turned into a card worth posting.
                    </p>
                    <a
                        href={`mailto:${SUPPORT_EMAIL}`}
                        className="mt-4 inline-block text-sm text-fg-muted underline-offset-4 hover:text-fg hover:underline"
                    >
                        {SUPPORT_EMAIL}
                    </a>
                </div>
                {GROUPS.map((g) => (
                    <div key={g.title}>
                        <h2 className="text-sm font-medium text-fg">{g.title}</h2>
                        <ul className="mt-4 space-y-2.5">
                            {g.links.map((l) => (
                                <li key={l.href}>
                                    <Link href={l.href} className="text-sm text-fg-muted transition hover:text-fg">
                                        {l.label}
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    </div>
                ))}
            </div>
            <div className="mx-auto flex max-w-[1240px] flex-col gap-2 border-t border-line px-5 py-6 text-xs text-fg-subtle sm:flex-row sm:items-center sm:justify-between md:px-8">
                <p>© {new Date().getFullYear()} DevRecap. Not affiliated with GitHub or LeetCode.</p>
                <a href={GITHUB_REPO_URL} target="_blank" rel="noreferrer" className="hover:text-fg">
                    Source on GitHub
                </a>
            </div>
        </footer>
    );
}
