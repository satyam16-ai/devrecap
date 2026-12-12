import type { Metadata } from 'next';
import Link from 'next/link';
import { LegalPage } from '@/components/site/LegalPage';
import { PRICE_LABEL } from '@/lib/pricing';
import { SUPPORT_EMAIL } from '@/lib/site';

export const metadata: Metadata = { title: 'Terms and conditions', alternates: { canonical: '/terms' } };

export default function TermsPage() {
    return (
        <LegalPage title="Terms and conditions">
            <p>
                These terms cover your use of DevRecap (devrecap.site). By using the site you agree to them. If you do not agree, please do not use
                the service.
            </p>

            <h2>What DevRecap does</h2>
            <p>
                DevRecap turns publicly available activity from GitHub and LeetCode into image cards. You can preview any card for free. Previews
                are lower resolution and carry a watermark.
            </p>

            <h2>Purchases</h2>
            <ul>
                <li>
                    Each HD card costs <strong>{PRICE_LABEL}</strong>, charged once per card. There is no subscription.
                </li>
                <li>One payment unlocks one card: the exact design and data shown when you paid. Changing the design later is a new card.</li>
                <li>Paid cards are saved to your account and can be downloaded again at any time.</li>
                <li>Payments are processed by Razorpay. Prices are in Indian rupees and include any applicable taxes.</li>
                <li>
                    Refunds are covered by our <Link href="/refund">refund policy</Link>.
                </li>
            </ul>

            <h2>Spotlight placements</h2>
<p>Spotlight is a separate paid promotion. You must own the featured profile or have permission to promote it, including all material in the card. A public preview may remain in the winners gallery. Report unauthorized promotions from the leaderboard or contact support.</p>
<p>Select one position per daily round. Bids are free to submit. A higher accepted bid takes priority. Only the person with the current offer can pay for the next 24-hour placement. Check My bids for the exact deadline. Missed offers may pass to the next bidder. Sandbox offers use test payments only.</p>
<h2>Acceptable use</h2>
            <ul>
                <li>Do not try to remove watermarks, bypass payment or access other people&apos;s purchases.</li>
                <li>Do not use the service to impersonate someone or to harass anyone.</li>
                <li>Do not send automated traffic that degrades the service for others.</li>
            </ul>

            <h2>Your content</h2>
            <p>
                If you upload a background photo, you confirm you have the right to use it. We only use it to render your card. Unused uploads are
                deleted after 24 hours.
            </p>

            <h2>Data accuracy</h2>
            <p>
                Card data comes from GitHub and LeetCode at the time the card is made. We do not control those services and cannot guarantee their
                data is complete or available. DevRecap is not affiliated with GitHub or LeetCode.
            </p>

            <h2>Changes and availability</h2>
            <p>
                We may update the service and these terms. The service is provided as is, without guarantees of uninterrupted availability. Our
                total liability for any claim is limited to the amount you paid for the card concerned.
            </p>

            <h2>Contact</h2>
            <p>
                Questions about these terms: <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>.
            </p>
        </LegalPage>
    );
}
