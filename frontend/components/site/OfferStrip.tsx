'use client';
import Link from 'next/link';
import { ArrowRight } from '@phosphor-icons/react';
import { useOffer } from '@/lib/client/offer';
import { rupeeLabel } from '@/lib/pricing';

// Site-wide launch offer bar. The places-left count is the real number from the server,
// and the bar goes away by itself once every launch place is taken.
export function OfferStrip() {
    const offer = useOffer();
    if (offer.known && offer.left <= 0) return null;
    return (
        <aside className="offer-strip" aria-label="Launch offer">
            <p>
                <strong>Launch offer:</strong>{' '}
                <span>
                    HD cards{' '}
                    <s>
                        <span className="sr-only">regular price </span>
                        {rupeeLabel(offer.list)}
                    </s>{' '}
                    <b>{rupeeLabel(offer.launch)}</b> for our first {offer.total} customers.
                </span>{' '}
                {offer.known ? (
                    <span className="offer-left">
                        {offer.left} of {offer.total} left
                    </span>
                ) : null}
            </p>
            <Link href="/create">
                Make your card <ArrowRight size={14} weight="bold" aria-hidden="true" />
            </Link>
        </aside>
    );
}
