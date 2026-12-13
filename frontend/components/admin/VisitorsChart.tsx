'use client';
import { useState, type KeyboardEvent } from 'react';
import { dayLabel, type TrafficDay } from '@/lib/admin/types';
import { segment, useWidth } from './RevenueChart';

// Daily visitors as bars; page views appear in the tooltip and the table. One series, so no legend.
const H = 232;
const PAD = { top: 14, right: 4, bottom: 30, left: 48 };
const count = (n: number) => n.toLocaleString('en-IN');

// A round axis maximum: 4 whole-number steps of 1, 2 or 5 times a power of ten
function scale(max: number) {
    const raw = Math.max(max, 4) / 4;
    const pow = 10 ** Math.floor(Math.log10(raw));
    const step = [1, 2, 5, 10].map((m) => m * pow).find((s) => s >= raw)!;
    return { max: step * 4, ticks: [0, 1, 2, 3, 4].map((i) => i * step) };
}

export function VisitorsChart({ days }: { days: TrafficDay[] }) {
    const [box, width] = useWidth();
    const [active, setActive] = useState<number | null>(null);

    const sum = days.reduce((a, d) => a + d.visitors, 0);
    const { max, ticks } = scale(Math.max(0, ...days.map((d) => d.visitors)));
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
                        aria-label={`Visitors for the last ${days.length} days: ${count(sum)} in total. Use the arrow keys to read each day, or open the table below.`}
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
                                    {count(t)}
                                </text>
                            </g>
                        ))}
                        {days.map((d, i) => {
                            const h = d.visitors > 0 ? Math.max(1, (d.visitors / max) * innerH) : 0;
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
                                    {h ? <path d={segment(x(i), PAD.top + innerH - h, bar, h, true)} fill="var(--adm-visits)" /> : null}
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
                                No visitors counted yet
                            </text>
                        ) : null}
                    </svg>
                ) : null}
                {tip && active !== null && width > 0 ? (
                    <div
                        className="adm-tip"
                        style={{
                            left: Math.min(Math.max(x(active) + bar / 2, 90), width - 90),
                            top: Math.max(y(tip.visitors) - 10, 60),
                        }}
                    >
                        <strong>{dayLabel(tip.day)}</strong>
                        <span>
                            <i style={{ background: 'var(--adm-visits)' }} />
                            Visitors<b>{count(tip.visitors)}</b>
                        </span>
                        <span className="total">
                            Page views<b>{count(tip.views)}</b>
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
                                <th className="num">Visitors</th>
                                <th className="num">Page views</th>
                            </tr>
                        </thead>
                        <tbody>
                            {days
                                .slice()
                                .reverse()
                                .map((d) => (
                                    <tr key={d.day}>
                                        <td>{dayLabel(d.day)}</td>
                                        <td className="num">{count(d.visitors)}</td>
                                        <td className="num">{count(d.views)}</td>
                                    </tr>
                                ))}
                        </tbody>
                    </table>
                </div>
            </details>
        </>
    );
}
