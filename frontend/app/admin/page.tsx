import { SiteHeader } from '@/components/site/SiteHeader';
import { SiteFooter } from '@/components/site/SiteFooter';
import { AdminPanel } from '@/components/admin/AdminPanel';
import '../admin.css';
export const metadata = { title: 'Admin', robots: { index: false } };
export default function Page() {
    return (
        <>
            <SiteHeader />
            <main id="main" className="min-h-[68vh]">
                <AdminPanel />
            </main>
            <SiteFooter />
        </>
    );
}
