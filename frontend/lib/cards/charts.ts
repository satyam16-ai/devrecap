import 'server-only';
import type { DayCell } from '@/lib/stats/types';
import type { Palette } from './catalog';

// Weekly activity as a line (area) or bar chart, drawn as an SVG image.
// Weeks start on 1 January; future days are left out.

export function weeklyTotals(days: DayCell[]): { values: number[]; weeks: number } {
    const weeks = Math.ceil(days.length / 7);
    const values: number[] = [];
    for (let i = 0; i < weeks; i++) {
        const slice = days.slice(i * 7, i * 7 + 7).filter((d) => !d.future);
        if (!slice.length) break;
        values.push(slice.reduce((s, d) => s + d.count, 0));
    }
    return { values, weeks };
}

const r1 = (n: number) => Math.round(n * 10) / 10;

export function activityChartUrl(
    kind: 'line' | 'bar' | 'monthly',
    days: DayCell[],
    palette: Palette,
    w: number,
    h: number,
    smooth = true,
): string {
    const { values, weeks } =
        kind === 'monthly'
            ? {
                  weeks: 12,
                  values: Array.from({ length: 12 }, (_, i) =>
                      days.reduce((a, d) => a + (!d.future && Number(d.date.slice(5, 7)) === i + 1 ? d.count : 0), 0),
                  ),
              }
            : weeklyTotals(days);
    const max = Math.max(1, ...values);
    const guides = [0.25, 0.5, 0.75]
        .map(
            (t) =>
                `<path d="M0 ${r1(h * t)}H${w}" stroke="${palette.text}" stroke-opacity="0.08" stroke-width="2" stroke-dasharray="6 8"/>`,
        )
        .join('');
    let body = '';

    if (kind === 'line') {
        const top = 10;
        const step = w / Math.max(1, weeks - 1);
        const pts = values.map((v, i) => [i * step, h - (v / max) * (h - top - 4) - 2] as const);
        const line = !smooth
            ? pts.map(([x, y], i) => (i ? 'L' : 'M') + r1(x) + ' ' + r1(y)).join('')
            : pts
                  .map(([x, y], i) =>
                      i === 0
                          ? 'M' + r1(x) + ' ' + r1(y)
                          : 'C' +
                            r1(x - step / 2) +
                            ' ' +
                            r1(pts[i - 1][1]) +
                            ' ' +
                            r1(x - step / 2) +
                            ' ' +
                            r1(y) +
                            ' ' +
                            r1(x) +
                            ' ' +
                            r1(y),
                  )
                  .join('');
        const lastX = pts.length ? pts[pts.length - 1][0] : 0;
        body =
            `<defs><linearGradient id="a" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="${palette.accent}" stop-opacity="0.4"/><stop offset="100%" stop-color="${palette.accent}" stop-opacity="0"/></linearGradient></defs>` +
            guides +
            (pts.length > 1
                ? `<path d="${line}L${r1(lastX)} ${h}L0 ${h}Z" fill="url(#a)"/><path d="${line}" fill="none" stroke="${palette.accent}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`
                : '');
    } else {
        const gap = 4;
        const bw = (w - gap * (weeks - 1)) / weeks;
        const sorted = values.filter((v) => v > 0).sort((a, b) => a - b);
        const q = (p: number) => sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))] ?? 1;
        const t = [q(0.25), q(0.5), q(0.75)];
        body =
            guides +
            values
                .map((v, i) => {
                    const bh = Math.max(6, (v / max) * (h - 6));
                    const lvl: number = v <= 0 ? -1 : v <= t[0] ? 0 : v <= t[1] ? 1 : v <= t[2] ? 2 : 3;
                    const fill = lvl < 0 ? `fill="${palette.text}" fill-opacity="0.1"` : `fill="${palette.heat[lvl]}"`;
                    return `<rect x="${r1(i * (bw + gap))}" y="${r1(h - bh)}" width="${r1(bw)}" height="${r1(bh)}" rx="${r1(Math.min(4, bw / 3))}" ${fill}/>`;
                })
                .join('');
    }

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`;
    return `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
}
