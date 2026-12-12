import { SiteHeader } from '@/components/site/SiteHeader';
import { SiteFooter } from '@/components/site/SiteFooter';
import { Spotlight } from '@/components/spotlight/Spotlight';
export const metadata = { title: 'My bids', robots: { index: false } };
export default function Page() {
    return (
        <>
            <SiteHeader />
            <main id="main" className="min-h-[68vh]">
                <Spotlight mine />
            </main>
            <SiteFooter />
        </>
    );
}
