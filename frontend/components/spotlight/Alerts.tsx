'use client';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { Bell, BellRinging, BellSlash } from '@phosphor-icons/react';
import { useAuth } from '@/components/auth/AuthProvider';

// Browser alerts: a few "new round" alerts a day, and, when signed in, alerts about your own bids.
// Hidden when the browser cannot receive push messages or the server has no push keys.

type State = 'checking' | 'off' | 'on' | 'blocked' | 'busy' | 'unsupported';

function keyBytes(base64: string) {
    const raw = atob((base64 + '='.repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/'));
    return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}
const supported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const never = () => () => {};

async function save(sub: PushSubscription, token?: string) {
    const r = await fetch('/api/spotlight/alerts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
        body: JSON.stringify({ subscription: sub.toJSON(), rounds: true }),
    });
    if (!r.ok) throw new Error('Could not turn on alerts.');
}

export function AlertsButton({ push, label = true }: { push?: string; label?: boolean }) {
    const { user } = useAuth();
    const [state, setState] = useState<State>('checking');
    const [error, setError] = useState('');
    // False on the server and in browsers without push, such as Safari on iPhone outside an installed app
    const canPush = useSyncExternalStore(never, supported, () => false);

    useEffect(() => {
        if (!push || !canPush) return;
        let alive = true;
        (async () => {
            const reg = await navigator.serviceWorker.getRegistration('/');
            const sub = await reg?.pushManager.getSubscription();
            if (!alive) return;
            if (Notification.permission === 'denied') return setState('blocked');
            setState(sub ? 'on' : 'off');
            // Link this browser to the account that just signed in, for alerts about their own bids
            if (sub && user) await save(sub, await user.getIdToken()).catch(() => {});
        })().catch(() => alive && setState('off'));
        return () => {
            alive = false;
        };
    }, [push, canPush, user]);

    if (!push || !canPush || state === 'checking' || state === 'unsupported') return null;

    async function toggle() {
        setError('');
        const was = state;
        setState('busy');
        try {
            if (was === 'on') {
                const reg = await navigator.serviceWorker.getRegistration('/');
                const sub = await reg?.pushManager.getSubscription();
                if (sub) {
                    await fetch('/api/spotlight/alerts', {
                        method: 'DELETE',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ endpoint: sub.endpoint }),
                    }).catch(() => {});
                    await sub.unsubscribe();
                }
                setState('off');
                return;
            }
            const permission = await Notification.requestPermission();
            if (permission !== 'granted') {
                setState(permission === 'denied' ? 'blocked' : 'off');
                return;
            }
            await navigator.serviceWorker.register('/sw.js', { scope: '/' });
            const reg = await navigator.serviceWorker.ready;
            const sub =
                (await reg.pushManager.getSubscription()) ??
                (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(push!) }));
            await save(sub, user ? await user.getIdToken() : undefined);
            setState('on');
        } catch (e) {
            setError((e as Error).message || 'Could not turn on alerts.');
            setState(was === 'busy' ? 'off' : was);
        }
    }

    const on = state === 'on';
    const text = state === 'blocked' ? 'Alerts blocked' : on ? 'Alerts on' : 'Alert me';
    const hint =
        state === 'blocked'
            ? 'Notifications are blocked for this site. Allow them in your browser settings to get round alerts.'
            : on
              ? 'You get a few new-round alerts a day, plus alerts about your own bids. Click to turn off.'
              : 'Get a browser alert when new Spotlight rounds open, a few times a day.';
    return (
        <button
            type="button"
            className={'alerts-btn' + (on ? ' on' : '')}
            aria-pressed={on}
            title={error || hint}
            disabled={state === 'busy' || state === 'blocked'}
            onClick={toggle}
        >
            {state === 'blocked' ? (
                <BellSlash size={15} weight="bold" aria-hidden />
            ) : on ? (
                <BellRinging size={15} weight="fill" aria-hidden />
            ) : (
                <Bell size={15} weight="bold" aria-hidden />
            )}
            {label ? text : <span className="sr-only">{text}</span>}
            {error ? (
                <span role="alert" className="sr-only">
                    {error}
                </span>
            ) : null}
        </button>
    );
}
