import type { ReactNode } from 'react';
import { SiteHeader } from './SiteHeader';
import { SiteFooter } from './SiteFooter';

export const LEGAL_UPDATED = '12 December 2026';

export function LegalPage({ title, children }: { title: string; children: ReactNode }) {
    return (
        <>
            <SiteHeader />
            <main id="main" className="mx-auto max-w-[760px] px-5 pb-24 pt-16 md:px-8">
                <span className="eyebrow">DevRecap / Help center</span><h1 className="mt-5 text-4xl font-semibold tracking-[-0.035em] md:text-5xl">{title}</h1>
                <p className="mt-3 text-sm text-fg-subtle">Last updated {LEGAL_UPDATED}</p>
                <div className="mt-10 border-t border-line pt-8 space-y-5 leading-relaxed text-fg-muted [&_a]:text-fg [&_a]:underline [&_a]:underline-offset-4 [&_h2]:pt-6 [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:tracking-tight [&_h2]:text-fg [&_li]:pl-1 [&_strong]:font-medium [&_strong]:text-fg [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-5">
                    {children}
                </div>
            </main>
            <SiteFooter />
        </>
    );
}
