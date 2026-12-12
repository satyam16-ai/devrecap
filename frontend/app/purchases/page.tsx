import Link from 'next/link'
import type { Metadata } from 'next';
import { SiteHeader } from '@/components/site/SiteHeader';
import { SiteFooter } from '@/components/site/SiteFooter';
import { PurchasesList } from '@/components/purchases/PurchasesList';

export const metadata: Metadata = { title: 'My cards', robots: { index: false } };

export default function PurchasesPage() {
    return (
        <>
            <SiteHeader />
            <main id="main" className="mx-auto min-h-[70dvh] max-w-[1240px] px-5 pb-24 pt-14 md:px-8">
                <span className="eyebrow">Personal collection</span><div className="between"><h1 className="title">My cards</h1><Link className="quiet" href="/my-bids">My bids & alerts →</Link></div>
                <p className="mt-3 max-w-[50ch] text-fg-muted">Every HD card you have bought. Download them again whenever you like.</p>
                <div className="mt-12">
                    <PurchasesList />
                </div>
            </main>
            <SiteFooter />
        </>
    );
}
