import { SiteHeader } from '@/components/site/SiteHeader';
import { SiteFooter } from '@/components/site/SiteFooter';
import { Admin } from '@/components/spotlight/Admin';
export const metadata = { title: 'Administration', robots: { index: false } };
export default function Page() {
    return (
        <>
            <SiteHeader />
            <main id="main" className="min-h-[68vh]">
                <Admin />
            </main>
            <SiteFooter />
        </>
    );
}
