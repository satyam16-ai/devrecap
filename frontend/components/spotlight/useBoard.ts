'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Board } from '@/lib/spotlight/types';

// Polls the public Spotlight board. The clock follows the server's, so every visitor sees the same deadline,
// and the board reloads right after a round closes so the new round appears without waiting for the next poll.
export function useBoard(every = 20000) {
    const [board, setBoard] = useState<Board | null>(null);
    const [failed, setFailed] = useState(false);
    const [now, setNow] = useState(0);
    const offset = useRef(0);
    const loaded = useRef(0);
    const busy = useRef(false);
    const tried = useRef(0);

    const load = useCallback(async () => {
        if (busy.current) return;
        busy.current = true;
        try {
            const r = await fetch('/api/spotlight', { cache: 'no-store' });
            if (!r.ok) throw new Error(String(r.status));
            const b: Board = await r.json();
            offset.current = b.now - Date.now();
            loaded.current = b.now;
            setBoard(b);
            setNow(b.now);
            setFailed(false);
        } catch {
            setFailed(true);
        } finally {
            busy.current = false;
        }
    }, []);

    useEffect(() => {
        const visible = () => {
            if (!document.hidden) void load();
        };
        visible();
        const poll = setInterval(visible, every);
        const tick = setInterval(() => setNow(Date.now() + offset.current), 1000);
        document.addEventListener('visibilitychange', visible);
        return () => {
            clearInterval(poll);
            clearInterval(tick);
            document.removeEventListener('visibilitychange', visible);
        };
    }, [load, every]);

    // A round just closed: fetch the new one a moment later
    const close = board?.bidding.close ?? 0;
    useEffect(() => {
        if (!close || now < close + 1500 || loaded.current >= close || document.hidden) return;
        if (Date.now() - tried.current < 5000) return;
        tried.current = Date.now();
        void load();
    }, [now, close, load]);

    return { board, failed, now, reload: load };
}
