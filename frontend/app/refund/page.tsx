import type { Metadata } from 'next';
import { LegalPage } from '@/components/site/LegalPage';
import { LAUNCH_CUSTOMERS, LAUNCH_LABEL, LIST_LABEL } from '@/lib/pricing';
import { SUPPORT_EMAIL } from '@/lib/site';

export const metadata: Metadata = { title: 'Cancellation and refund policy', alternates: { canonical: '/refund' } };

export default function RefundPage() {
    return (
        <LegalPage title="Cancellation and refund policy">
            <p>
                DevRecap sells digital cards at {LIST_LABEL} each ({LAUNCH_LABEL} for our first {LAUNCH_CUSTOMERS} customers). Because you can preview every card for free before paying, a card is
                considered delivered once its HD file has been downloaded.
            </p>

            <h2>When you get a full refund</h2>
            <ul>
                <li>You were charged but the HD card could not be delivered and we cannot fix it within 48 hours.</li>
                <li>You were charged more than once for the same card.</li>
                <li>The HD card differs from the preview you paid for because of an error on our side.</li>
            </ul>

            <h2>When refunds do not apply</h2>
            <ul>
                <li>The card was delivered as previewed and you changed your mind.</li>
                <li>The public data on GitHub or LeetCode was different from what you expected. The preview always shows the data before you pay.</li>
            </ul>

            <h2>Cancellations</h2>
            <p>There is nothing to cancel: there are no subscriptions or recurring charges. Every card is a one-time payment.</p>

            <h2>Spotlight payments</h2><p>Bidding by itself carries no charge: you pay only after winning a spot. A payment that arrives after its window closes is not used for a placement and is refunded. For a duplicate charge, late payment or missing placement, send your payment reference to support for review.</p><h2>How to ask for a refund</h2>
            <p>
                Email <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a> from the address you signed in with, within 7 days of the payment.
                Include the Razorpay payment id or the date and amount. Approved refunds go back to the original payment method within 5 to 7
                business days.
            </p>
        </LegalPage>
    );
}
