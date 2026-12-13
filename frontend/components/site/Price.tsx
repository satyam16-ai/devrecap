'use client';
import { useOffer } from '@/lib/client/offer';
import { rupeeLabel } from '@/lib/pricing';

// The card price this visitor pays, with the regular price struck out during the launch offer.
// plain: just the amount (inside buttons). heading: the landing pricing headline style.
export function Price({ plain = false, heading = false }: { plain?: boolean; heading?: boolean }) {
    const offer = useOffer();
    const now = rupeeLabel(offer.price);
    const was = rupeeLabel(offer.list);
    const sale = offer.price < offer.list;
    if (plain) return <>{now}</>;
    if (heading)
        return (
            <>
                {sale ? (
                    <>
                        <s className="was">
                            <span className="sr-only">regular price </span>
                            {was}
                        </s>{' '}
                    </>
                ) : null}
                <em>{now}.</em>
            </>
        );
    if (!sale) return <>{now}</>;
    return (
        <span className="price-tag">
            <s>
                <span className="sr-only">Regular price </span>
                {was}
            </s>{' '}
            <span className="sr-only">, offer price </span>
            {now}
        </span>
    );
}
