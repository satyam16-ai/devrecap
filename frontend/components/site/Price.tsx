import { LIST_LABEL, ON_OFFER, PRICE_LABEL } from '@/lib/pricing';

// The card price, with the regular price struck out while the offer runs
export function Price() {
    if (!ON_OFFER) return <>{PRICE_LABEL}</>;
    return (
        <span className="price-tag">
            <s>
                <span className="sr-only">Regular price </span>
                {LIST_LABEL}
            </s>{' '}
            <span className="sr-only">, offer price </span>
            {PRICE_LABEL}
        </span>
    );
}
