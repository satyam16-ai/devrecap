'use client';

import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { CheckCircle, DownloadSimple, WarningCircle, X } from '@phosphor-icons/react';
import type { CheckoutStep } from '@/lib/client/checkout';

export type BuyState =
    | { phase: 'idle' }
    | { phase: 'working'; step: CheckoutStep | 'downloading' }
    | { phase: 'done'; purchaseId: string; paidVia?: string }
    | { phase: 'error'; message: string; purchaseId?: string };

const STEP_LABEL: Record<CheckoutStep | 'downloading', string> = {
    creating: 'Preparing your order…',
    paying: 'Waiting for payment…',
    verifying: 'Confirming your payment…',
    downloading: 'Rendering your HD card…',
};

export function BuyDialog({
    state,
    onClose,
    onDownloadAgain,
    onRetry,
}: {
    state: BuyState;
    onClose: () => void;
    onDownloadAgain: (purchaseId: string) => void;
    onRetry: () => void;
}) {
    const ref = useRef<HTMLDialogElement>(null);
    // The Razorpay window sits on top while paying; our dialog only shows around it
    const open = state.phase !== 'idle' && !(state.phase === 'working' && state.step === 'paying');

    useEffect(() => {
        const el = ref.current;
        if (!el) return;
        if (open && !el.open) el.showModal();
        if (!open && el.open) el.close();
    }, [open]);

    const busy = state.phase === 'working';

    return (
        <dialog
            ref={ref}
            onCancel={(e) => {
                if (busy) e.preventDefault();
            }}
            onClose={() => !busy && onClose()}
            aria-labelledby="buy-title"
            className="m-auto w-[min(92vw,420px)] overscroll-contain rounded-[var(--radius-surface)] border border-line bg-ink-900 p-0 text-fg shadow-[0_30px_80px_-20px_rgba(0,0,0,0.7)] backdrop:bg-ink-950/70 backdrop:backdrop-blur-sm"
        >
            <div className="relative p-7">
                {!busy ? (
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close"
                        className="absolute right-4 top-4 grid size-9 place-items-center rounded-full text-fg-muted transition hover:bg-ink-800 hover:text-fg"
                    >
                        <X size={18} />
                    </button>
                ) : null}

                {state.phase === 'working' ? (
                    <div aria-live="polite">
                        <div
                            className="size-10 animate-spin rounded-full border-2 border-line-strong border-t-volt"
                            aria-hidden
                        />
                        <h2 id="buy-title" className="mt-5 text-xl font-semibold tracking-tight">
                            {STEP_LABEL[state.step]}
                        </h2>
                        <p className="mt-1.5 text-sm text-fg-muted">This takes a few seconds. Please keep this tab open.</p>
                    </div>
                ) : null}

                {state.phase === 'done' ? (
                    <div aria-live="polite">
                        <CheckCircle style={{ animation: 'rise .65s ease-out' }} size={40} weight="fill" className="text-volt" />
                        <h2 id="buy-title" className="mt-4 text-xl font-semibold tracking-tight">
                            Your edition is ready
                        </h2>
                        <p className="mt-1.5 text-sm leading-relaxed text-fg-muted">
                            {state.paidVia === 'legacy-credit'
                                ? 'We used a credit you already paid for on the old site. '
                                : 'Payment confirmed. '}
                            It is saved under My cards, so you can download it again any time.
                        </p>
                        <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
                            <button
                                type="button"
                                onClick={() => onDownloadAgain(state.purchaseId)}
                                className="flex h-11 flex-1 items-center justify-center gap-2 rounded-full bg-volt font-semibold text-volt-ink transition hover:bg-[#e0ff6e] active:scale-[0.98]"
                            >
                                <DownloadSimple size={18} weight="bold" /> Download again
                            </button>
                            <Link
                                href="/purchases"
                                className="flex h-11 flex-1 items-center justify-center rounded-full border border-line-strong font-medium transition hover:bg-ink-800"
                            >
                                My cards
                            </Link>
                        </div>
                        <Link className="quiet mt-3 w-full" href="/leaderboard">
                            Explore Spotlight bids
                        </Link>
                        <button
                            type="button"
                            className="quiet mt-3 w-full"
                            onClick={() => {
                                if (navigator.share)
                                    void navigator
                                        .share({ url: window.location.href, title: 'My DevRecap edition' })
                                        .catch(() => {});
                                else
                                    window.open(
                                        'https://twitter.com/intent/tweet?url=' + encodeURIComponent(window.location.href),
                                        '_blank',
                                        'noopener,noreferrer',
                                    );
                            }}
                        >
                            Share public design
                        </button>
                    </div>
                ) : null}

                {state.phase === 'error' ? (
                    <div role="alert">
                        <WarningCircle size={40} weight="fill" className="text-danger" />
                        <h2 id="buy-title" className="mt-4 text-xl font-semibold tracking-tight">
                            {state.purchaseId ? 'Paid, but the download failed' : 'That did not go through'}
                        </h2>
                        <p className="mt-1.5 text-sm leading-relaxed text-fg-muted">{state.message}</p>
                        <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
                            <button
                                type="button"
                                onClick={state.purchaseId ? () => onDownloadAgain(state.purchaseId!) : onRetry}
                                className="flex h-11 flex-1 items-center justify-center rounded-full bg-fg font-semibold text-ink-950 transition hover:bg-white active:scale-[0.98]"
                            >
                                Try again
                            </button>
                            <button
                                type="button"
                                onClick={onClose}
                                className="flex h-11 flex-1 items-center justify-center rounded-full border border-line-strong font-medium transition hover:bg-ink-800"
                            >
                                Close
                            </button>
                        </div>
                    </div>
                ) : null}
            </div>
        </dialog>
    );
}
