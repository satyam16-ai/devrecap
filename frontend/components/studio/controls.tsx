'use client';

import clsx from 'clsx';
import type { ReactNode } from 'react';

export function Section({ title, children, aside, icon, className }: { title: string; children: ReactNode; aside?: ReactNode; icon?: ReactNode; className?: string }) {
    return (
        <section className={clsx('border-t border-line px-5 py-6 md:px-6', className)}>
            <div className="mb-3.5 flex items-center justify-between gap-3">
                <h2 className="flex items-center gap-2 text-sm font-medium text-fg">
                    {icon ? (
                        <span aria-hidden className="text-fg-subtle">
                            {icon}
                        </span>
                    ) : null}
                    {title}
                </h2>
                {aside}
            </div>
            {children}
        </section>
    );
}

interface SegOption<T extends string> {
    value: T;
    label: ReactNode;
    hint?: string;
}

export function Segmented<T extends string>({
    value,
    options,
    onChange,
    label,
}: {
    value: T;
    options: SegOption<T>[];
    onChange: (v: T) => void;
    label: string;
}) {
    return (
        <div role="radiogroup" aria-label={label} className="flex rounded-full border border-line bg-ink-950 p-1">
            {options.map((o) => (
                <button
                    key={o.value}
                    type="button"
                    role="radio"
                    aria-checked={value === o.value}
                    onClick={() => onChange(o.value)}
                    className={clsx(
                        'flex h-9 flex-1 items-center justify-center gap-1.5 rounded-full px-3 text-sm transition',
                        value === o.value ? 'bg-fg font-medium text-ink-950' : 'text-fg-muted hover:text-fg',
                    )}
                >
                    {o.label}
                    {o.hint ? <span className={clsx('font-mono text-xs', value === o.value ? 'text-ink-950/60' : 'text-fg-subtle')}>{o.hint}</span> : null}
                </button>
            ))}
        </div>
    );
}

export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
    return (
        <button
            type="button"
            role="switch"
            aria-checked={checked}
            onClick={() => onChange(!checked)}
            className="flex w-full items-center justify-between gap-3 rounded-lg py-2 text-left text-sm text-fg-muted transition hover:text-fg"
        >
            <span className={checked ? 'text-fg' : undefined}>{label}</span>
            <span
                aria-hidden
                className={clsx(
                    'relative h-6 w-10 shrink-0 rounded-full border transition',
                    checked ? 'border-volt bg-volt' : 'border-line-strong bg-ink-800',
                )}
            >
                <span
                    className={clsx(
                        'absolute top-0.5 size-[18px] rounded-full transition-transform duration-200',
                        checked ? 'translate-x-[18px] bg-volt-ink' : 'translate-x-0.5 bg-fg-muted',
                    )}
                />
            </span>
        </button>
    );
}
