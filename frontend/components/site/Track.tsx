'use client';
import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';

// Reports each page view to our own server for the admin visitor counts. No cookies are set.
export function Track() {
    const path = usePathname();
    const first = useRef(true);
    useEffect(() => {
        if (navigator.webdriver) return; // automated browsers
        const body: Record<string, string> = { p: location.pathname };
        if (first.current) {
            // Where the visitor came from only matters on the page they landed on
            first.current = false;
            body.r = document.referrer;
            const q = new URLSearchParams(location.search);
            const tag = q.get('ref') || q.get('utm_source');
            if (tag) body.s = tag;
        }
        const data = JSON.stringify(body);
        if (!navigator.sendBeacon?.('/api/hit', data)) fetch('/api/hit', { method: 'POST', body: data, keepalive: true }).catch(() => {});
    }, [path]);
    return null;
}
