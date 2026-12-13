'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { CreditCard, Gavel, Gift, Question, Sparkle, Timer, Trophy, X } from '@phosphor-icons/react';
import { PRICE_LABEL } from '@/lib/pricing';
import { defaults, MIN, money, type Board } from '@/lib/spotlight/types';
import { AlertsButton } from '@/components/spotlight/Alerts';
import { every, lasting } from '@/lib/spotlight/format';

// Explains Spotlight in five steps. Opens by itself once per browser while Spotlight is on,
// and any time from its "How it works" button.

const SEEN = 'devrecap:spotlight-howto:v2';

export function HowItWorks({ board, auto = false }: { board?: Board | null; auto?: boolean }) {
    const [open, setOpen] = useState(false);
    const ref = useRef<HTMLDialogElement>(null);

    // First visit while bidding is on: open once, a moment after the page settles
    const live = !!board && board.mode !== 'off';
    useEffect(() => {
        if (!auto || !live) return;
        let seen = true;
        try {
            seen = localStorage.getItem(SEEN) === '1';
        } catch {
            // storage blocked: do not nag on every visit
        }
        if (seen) return;
        const t = setTimeout(() => setOpen(true), 1200);
        return () => clearTimeout(t);
    }, [auto, live]);

    useEffect(() => {
        const d = ref.current;
        if (!d) return;
        if (open && !d.open) d.showModal();
        if (!open && d.open) d.close();
    }, [open]);

    const close = () => {
        setOpen(false);
        try {
            localStorage.setItem(SEEN, '1');
        } catch {}
    };

    const period = Math.round((board?.period ?? defaults.period * MIN) / MIN);
    const minutes = Math.round((board?.window ?? defaults.window * MIN) / MIN);
    const spots = board?.spots ?? defaults.spots;
    const minimum = money(board?.minimum ?? defaults.minimum);
    const step = money(board?.step ?? defaults.step);

    const items = [
        {
            icon: CreditCard,
            title: 'Make your card',
            text: `Buy any HD card for ${PRICE_LABEL}. That card is what gets featured.`,
        },
        {
            icon: Gavel,
            title: `Bid from ${minimum}`,
            text: `A new round opens ${every(period)}. Bidding is free. There are no fixed prices per spot.`,
        },
        {
            icon: Trophy,
            title: `Top ${spots} win`,
            text: `When the round closes, the ${spots} highest bids win. A higher bid gets a higher spot.`,
        },
        {
            icon: Timer,
            title: `Pay within ${minutes} minutes`,
            text: 'Winners pay their own bid from My bids. A missed payment passes the spot to the next bidder.',
        },
        {
            icon: Sparkle,
            title: `Featured for ${lasting(period)}`,
            text: 'Your card, name and photo show on the home page until the next winners arrive.',
        },
    ];

    return (
        <>
            <button type="button" className="howto-open" onClick={() => setOpen(true)}>
                <Question size={15} weight="bold" aria-hidden /> How it works
            </button>
            <dialog
                ref={ref}
                className="sheet howto"
                aria-labelledby="howto-title"
                onClose={close}
                onClick={(e) => e.target === ref.current && close()}
            >
                <button type="button" className="circle float-right" aria-label="Close" onClick={close}>
                    <X />
                </button>
                <h2 id="howto-title">How Spotlight works</h2>
                <p className="howto-lead">
                    {spots} spots on the DevRecap home page. A new round {every(period)}, all day.
                </p>
                <ol className="howto-steps">
                    {items.map(({ icon: Icon, title, text }, i) => (
                        <li key={title}>
                            <span className="howto-num" aria-hidden>
                                <Icon size={18} weight="duotone" />
                            </span>
                            <div>
                                <b>
                                    <span className="sr-only">Step {i + 1}: </span>
                                    {title}
                                </b>
                                <small>{text}</small>
                            </div>
                        </li>
                    ))}
                </ol>
                {board?.prize ? (
                    <p className="howto-prize">
                        <Gift size={18} weight="fill" aria-hidden />
                        <span>
                            This round&apos;s prize: finish #1 with {money(board.prize.minimum)} or more and win{' '}
                            <b>{board.prize.title}</b>.
                        </span>
                    </p>
                ) : null}
                <p className="howto-note">
                    To raise your own bid, add at least {step}. Equal bids rank by who bid first.
                </p>
                <div className="howto-actions">
                    <button type="button" className="action" onClick={close}>
                        Got it
                    </button>
                    <Link className="quiet" href="/my-bids" onClick={close}>
                        My bids
                    </Link>
                    <AlertsButton push={board?.push} />
                </div>
            </dialog>
        </>
    );
}
