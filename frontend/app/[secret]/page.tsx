import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { SiteHeader } from '@/components/site/SiteHeader';
import { SiteFooter } from '@/components/site/SiteFooter';
import { AdminPanel } from '@/components/admin/AdminPanel';
import { isAdminPath } from '@/lib/admin/access';
import { GA_ID } from '@/lib/site';
import '../admin.css';

// The admin panel lives only at the secret address in ADMIN_PATH. Every other address here is a normal 404.
export const dynamic = 'force-dynamic';
type Props = { params: Promise<{ secret: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
    const { secret } = await params;
    if (!isAdminPath(secret)) return {};
    return { title: 'Admin', robots: { index: false, follow: false }, referrer: 'no-referrer' };
}

export default async function Page({ params }: Props) {
    const { secret } = await params;
    if (!isAdminPath(secret)) notFound();
    return (
        <>
            {/* Keeps the secret address out of Google Analytics, which runs after this */}
            <script dangerouslySetInnerHTML={{ __html: `window['ga-disable-${GA_ID}']=true;` }} />
            <SiteHeader />
            <main id="main" className="min-h-[68vh]">
                <AdminPanel />
            </main>
            <SiteFooter />
        </>
    );
}
