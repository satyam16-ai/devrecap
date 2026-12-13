'use client';
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { dayLabel, rupees, type Day } from '@/lib/admin/types';

// Stacked daily revenue: cards on the baseline, Spotlight on top. Colors validated for the dark surface.
const H = 232;
const PAD = { top: 14, right: 4, bottom: 30, left: 60 };
const series = [
    { key: 'cards', label: 'Cards', color: 'var(--adm-cards)' },
    { key: 'spotlight', label: 'Spotlight', color: 'var(--adm-spot)' },
] as const;

// A round axis maximum in paise: 4 steps of 1, 2, 2.5 or 5 times a power of ten rupees
function scale(max: number) {
    const raw = Math.max(max, 4000) / 4 / 100;
    const pow = 10 ** Math.floor(Math.log10(raw));
    const step = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => s >= raw)! * 100;
    return { max: step * 4, ticks: [0, 1, 2, 3, 4].map((i) => i * step) };
}

// A bar segment with rounded top corners only; the end that meets the baseline stays square
export function segment(x: number, top: number, w: number, h: number, round: boolean) {
    const r = round ? Math.min(4, w / 2, h) : 0;
    const b = top + h;
    return `M${x},${b}V${top + r}Q${x},${top} ${x + r},${top}H${x + w - r}Q${x + w},${top} ${x + w},${top + r}V${b}Z`;
}

// Width of a chart box, kept current as the page resizes
export function useWidth() {
    const box = useRef<HTMLDivElement>(null);
    const [width, setWidth] = useState(0);
    useEffect(() => {
        const el = box.current;
        if (!el) return;
        const observer = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
        observer.observe(el);
        return () => observer.disconnect();
    }, []);
    return [box, width] as const;
}

export function Legend() {
    return (
        <ul className="adm-legend" aria-hidden="true">
            {series.map((s) => (
                <li key={s.key}>
                    <i style={{ background: s.color }} />
                    {s.label}
                </li>
            ))}
        </ul>
    );
}

export function RevenueChart({ days }: { days: Day[] }) {
    const [box, width] = useWidth();
    const [active, setActive] = useState<number | null>(null);

    const totals = days.map((d) => d.cards + d.spotlight);
    const sum = totals.reduce((a, b) => a + b, 0);
    const { max, ticks } = scale(Math.max(0, ...totals));
    const innerW = Math.max(0, width - PAD.left - PAD.right);
    const innerH = H - PAD.top - PAD.bottom;
    const step = days.length ? innerW / days.length : 0;
    const bar = Math.max(2, Math.min(26, step - Math.max(3, step * 0.3)));
    const y = (v: number) => PAD.top + innerH - (v / max) * innerH;
    const x = (i: number) => PAD.left + i * step + (step - bar) / 2;

    function keys(e: KeyboardEvent) {
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight' && e.key !== 'Home' && e.key !== 'End') return;
        e.preventDefault();
        const last = days.length - 1;
        const at = active ?? last;
        setActive(
            e.key === 'Home' ? 0 : e.key === 'End' ? last : Math.min(last, Math.max(0, at + (e.key === 'ArrowLeft' ? -1 : 1))),
        );
    }

    const tip = active === null ? null : days[active];
    return (
        <>
            <div className="adm-chart" ref={box} style={{ height: H }}>
                {width > 0 ? (
                    <svg
                        width={width}
                        height={H}
                        role="img"
                        aria-label={`Revenue for the last ${days.length} days: ${rupees(sum)} in total. Use the arrow keys to read each day, or open the table below.`}
                        tabIndex={0}
                        onKeyDown={keys}
                        onFocus={() => setActive((a) => a ?? days.length - 1)}
                        onBlur={() => setActive(null)}
                        onMouseLeave={() => setActive(null)}
                    >
                        {ticks.map((t) => (
                            <g key={t}>
                                <line
                                    x1={PAD.left}
                                    x2={width - PAD.right}
                                    y1={y(t)}
                                    y2={y(t)}
                                    stroke={t === 0 ? 'var(--adm-axis)' : 'var(--adm-grid)'}
                                    strokeWidth={1}
                                />
                                <text x={PAD.left - 10} y={y(t)} dy="0.32em" textAnchor="end" className="adm-axis">
                                    {rupees(t)}
                                </text>
                            </g>
                        ))}
                        {days.map((d, i) => {
                            const cards = d.cards > 0 ? Math.max(1, (d.cards / max) * innerH) : 0;
                            const spot = d.spotlight > 0 ? Math.max(1, (d.spotlight / max) * innerH) : 0;
                            const base = PAD.top + innerH;
                            const gap = cards && spot ? 2 : 0;
                            return (
                                <g key={d.day}>
                                    {active === i ? (
                                        <rect
                                            x={PAD.left + i * step + 1}
                                            y={PAD.top}
                                            width={Math.max(0, step - 2)}
                                            height={innerH}
                                            rx={6}
                                            fill="var(--adm-hover)"
                                        />
                                    ) : null}
                                    {cards ? (
                                        <path d={segment(x(i), base - cards, bar, cards, !spot)} fill="var(--adm-cards)" />
                                    ) : null}
                                    {spot ? (
                                        <path
                                            d={segment(x(i), base - cards - gap - spot, bar, spot, true)}
                                            fill="var(--adm-spot)"
                                        />
                                    ) : null}
                                    {(days.length - 1 - i) % 7 === 0 ? (
                                        <text x={x(i) + bar / 2} y={H - 8} textAnchor="middle" className="adm-axis">
                                            {dayLabel(d.day)}
                                        </text>
                                    ) : null}
                                    <rect
                                        x={PAD.left + i * step}
                                        y={PAD.top}
                                        width={step}
                                        height={innerH}
                                        fill="transparent"
                                        onMouseEnter={() => setActive(i)}
                                    />
                                </g>
                            );
                        })}
                        {sum === 0 ? (
                            <text x={PAD.left + innerW / 2} y={PAD.top + innerH / 2} textAnchor="middle" className="adm-axis">
                                No revenue in the last 30 days yet
                            </text>
                        ) : null}
                    </svg>
                ) : null}
                {tip && active !== null && width > 0 ? (
                    <div
                        className="adm-tip"
                        style={{
                            left: Math.min(Math.max(x(active) + bar / 2, 90), width - 90),
                            top: Math.max(y(totals[active]) - 10, 60),
                        }}
                    >
                        <strong>{dayLabel(tip.day)}</strong>
                        {series.map((s) => (
                            <span key={s.key}>
                                <i style={{ background: s.color }} />
                                {s.label}
                                <b>{rupees(tip[s.key])}</b>
                            </span>
                        ))}
                        <span className="total">
                            Total<b>{rupees(totals[active])}</b>
                        </span>
                    </div>
                ) : null}
            </div>
            <details className="adm-tableview">
                <summary>Show as a table</summary>
                <div className="adm-table">
                    <table>
                        <thead>
                            <tr>
                                <th>Day</th>
                                <th className="num">Cards</th>
                                <th className="num">Spotlight</th>
                                <th className="num">Total</th>
                            </tr>
                        </thead>
                        <tbody>
                            {days
                                .slice()
                                .reverse()
                                .map((d) => (
                                    <tr key={d.day}>
                                        <td>{dayLabel(d.day)}</td>
                                        <td className="num">{rupees(d.cards)}</td>
                                        <td className="num">{rupees(d.spotlight)}</td>
                                        <td className="num">{rupees(d.cards + d.spotlight)}</td>
                                    </tr>
                                ))}
                        </tbody>
                    </table>
                </div>
            </details>
        </>
    );
}
