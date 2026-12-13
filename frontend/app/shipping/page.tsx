import type { Metadata } from 'next';
import Link from 'next/link';
import { LegalPage } from '@/components/site/LegalPage';
import { SUPPORT_EMAIL } from '@/lib/site';

export const metadata: Metadata = { title: 'Shipping and delivery policy', alternates: { canonical: '/shipping' } };

export default function ShippingPage() {
    return (
        <LegalPage title="Shipping and delivery policy">
            <p>DevRecap does not ship physical products. Card purchases are digital image files. Spotlight placements are displayed online during their round&apos;s featured period. Spotlight prizes are digital subscriptions or codes sent by email.</p>

            <h2>How delivery works</h2>
            <ul>
                <li>After your payment is confirmed, your HD card downloads in the browser straight away, usually within a few seconds.</li>
                <li>
                    Every paid card is also saved under <Link href="/purchases">My cards</Link>, where you can download it again from any device
                    after signing in.
                </li>
                <li>Files are PNG images: 1080 x 1350 pixels for feed cards and 1080 x 1920 pixels for story cards.</li>
            </ul>

            <h2>If something goes wrong</h2>
            <p>
                If your payment went through but the download did not start, open My cards: we re-check every payment with Razorpay there. If the
                card still does not appear within an hour, email <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a> and we will deliver it or
                refund you.
            </p>
        </LegalPage>
    );
}
