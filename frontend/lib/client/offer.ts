'use client';
import { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { useAuth } from '@/components/auth/AuthProvider';
import { LAUNCH_CUSTOMERS, LAUNCH_PAISE, LIST_PAISE, type Offer } from '@/lib/pricing';

// Until the server answers, show the launch price without a count
const assumed: Offer = { price: LAUNCH_PAISE, list: LIST_PAISE, launch: LAUNCH_PAISE, total: LAUNCH_CUSTOMERS, left: 0, yours: false };

// One request per account per minute, shared by every price on the page
const requests = new Map<string, { at: number; offer: Promise<Offer> }>();
function load(user: User | null) {
    const key = user?.uid ?? '';
    const hit = requests.get(key);
    if (hit && Date.now() - hit.at < 60_000) return hit.offer;
    const offer = (async () => {
        const token = user ? await user.getIdToken() : null;
        const r = await fetch('/api/offer', { cache: 'no-store', headers: token ? { Authorization: 'Bearer ' + token } : {} });
        if (!r.ok) throw new Error('offer unavailable');
        return (await r.json()) as Offer;
    })();
    requests.set(key, { at: Date.now(), offer });
    offer.catch(() => requests.delete(key));
    return offer;
}

export function useOffer(): Offer & { known: boolean } {
    const { user, loading } = useAuth();
    const [offer, setOffer] = useState<Offer | null>(null);
    useEffect(() => {
        if (loading) return;
        let on = true;
        load(user).then(
            (o) => on && setOffer(o),
            () => {},
        );
        return () => {
            on = false;
        };
    }, [user, loading]);
    return offer ? { ...offer, known: true } : { ...assumed, known: false };
}
