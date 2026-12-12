import Link from 'next/link';
import { SiteHeader } from '@/components/site/SiteHeader';
import { LogoMark } from '@/components/brand/Logo';

export default function NotFound() {
    return (
        <>
            <SiteHeader />
            <main id="main" className="mx-auto flex min-h-[calc(100dvh-64px)] max-w-[1240px] flex-col items-start justify-center px-5 md:px-8">
                <span className="eyebrow mb-4">DevRecap / 404</span><LogoMark className="size-12 text-fg" />
                <h1 className="mt-8 text-4xl font-semibold tracking-[-0.035em] md:text-6xl">Page not found.</h1>
                <p className="mt-4 max-w-[44ch] text-lg text-fg-muted">
                    This page does not exist, or that developer could not be found on GitHub or LeetCode.
                </p>
                <Link href="/" className="mt-9 inline-flex h-12 items-center rounded-full bg-volt px-6 font-semibold text-volt-ink transition hover:bg-[#e0ff6e]">
                    Back to DevRecap
                </Link>
            </main>
        </>
    );
}
