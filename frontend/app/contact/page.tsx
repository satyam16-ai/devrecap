import type { Metadata } from 'next';
import Link from 'next/link';
import { LegalPage } from '@/components/site/LegalPage';
import { SITE_URL, SUPPORT_EMAIL } from '@/lib/site';

export const metadata: Metadata = { title: 'Contact', alternates: { canonical: '/contact' } };

export default function ContactPage() {
    return (
        <LegalPage title="Contact">
            <p>Questions, payment problems or feedback: we read every message and usually reply within one working day.</p>
            <ul>
                <li>
                    Email: <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>
                </li>
                <li>
                    Website: <a href={SITE_URL}>{SITE_URL.replace(/^https?:\/\//, '')}</a>
                </li>
            </ul>
            <p>
                For a payment issue, include the Razorpay payment id (it is in the receipt email from Razorpay) or the date and amount. You can also
                check <Link href="/purchases">My cards</Link> first: paid cards appear there even if the download did not start.
            </p>
        </LegalPage>
    );
}
