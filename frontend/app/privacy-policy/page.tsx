import type { Metadata } from 'next';
import { LegalPage } from '@/components/site/LegalPage';
import { SUPPORT_EMAIL } from '@/lib/site';

export const metadata: Metadata = { title: 'Privacy policy', alternates: { canonical: '/privacy-policy' } };

export default function PrivacyPage() {
    return (
        <LegalPage title="Privacy policy">
            <p>We collect as little as we can to make your cards and keep your purchases safe. We do not sell your data or use it for advertising.</p>

            <h2>What we collect</h2>
            <ul>
                <li>
                    <strong>Account:</strong> when you sign in with Google or GitHub (through Firebase Authentication) we receive your user id,
                    name, email and profile photo. We keep these with the dates you first and last signed in, so we can help you with
                    purchases and support. We do not receive or store your passwords or GitHub access tokens.
                </li>
                <li>
                    <strong>Purchases:</strong> for each paid card we store the card design, the public stats it shows, the amount and the
                    Razorpay order and payment ids.
                </li>
                <li>
                    <strong>Uploads:</strong> background photos you upload are re-encoded and stored to render your card. Photos not used in a paid
                    card are deleted after 24 hours.
                </li>
                <li>
                    <strong>Usage:</strong> we use Google Analytics to count visits, and keep short-lived server logs with IP addresses to prevent
                    abuse. We also count visits on our own server without cookies. We keep only daily totals of pages viewed, the site that
                    linked you here and your device type, plus a one-way code made from your IP address and browser. The code changes every day
                    and is deleted after two days, so it cannot follow you over time.
                </li>
            </ul>

            <h2>Public developer data</h2>
            <p>
                Cards are built from public GitHub and LeetCode profile data. We cache it for a few hours to keep the site fast. Anyone can make a
                card for a public username, just as anyone can view that public profile.
            </p>

            <h2>Spotlight</h2><p>We store your bids, placement consent, account notifications, payment references and reports. While you bid or are featured, your handle, display name and profile photo from your card are public, and your email too if you choose to show it. A featured card, including its quote and background, is public during placement and can appear in Spotlight history. If you ask for email updates, we use your sign-in email to tell you when you are outbid or win. When you pay for a spot, we keep your sign-in email privately to deliver any prize. If you turn on browser alerts, we store the push address your browser gives us, and you can turn alerts off at any time. Contact support to request removal.</p><h2>Payments</h2>
            <p>Payments are handled by Razorpay. Your card, UPI and bank details go directly to Razorpay and never reach our servers.</p>

            <h2>Your choices</h2>
            <p>
                To delete your account data and purchase history, email <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a> from the address
                you signed in with. We will confirm within 7 days. We may keep payment records where the law requires it.
            </p>
        </LegalPage>
    );
}
