import 'server-only';
import type { Palette, PatternId } from './catalog';

// Theme background art, drawn as one SVG per (pattern, palette, size) and placed
// behind the card content. Deterministic: the same inputs always give the same art,
// so a paid download matches the preview.

const cache = new Map<string, string>();

export function patternDataUrl(palette: Palette, w: number, h: number): string | null {
    if (palette.pattern === 'glow') return null;
    const key = `${palette.id}|${palette.accent}|${palette.pattern}|${w}x${h}`;
    let url = cache.get(key);
    if (!url) {
        const svg = draw(palette.pattern, palette, w, h);
        url = `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
        if (cache.size > 200) cache.clear();
        cache.set(key, url);
    }
    return url;
}

// Raw SVG of a pattern, for texture swatches in the studio
export function patternSvg(palette: Palette, w: number, h: number): string | null {
    return palette.pattern === 'glow' ? null : draw(palette.pattern, palette, w, h);
}

// ---------- helpers ----------

function rng(seedText: string) {
    let a = 0;
    for (const ch of seedText) a = (Math.imul(a ^ ch.charCodeAt(0), 2654435761) >>> 0) + 1;
    return () => {
        a |= 0;
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

const r1 = (n: number) => Math.round(n * 10) / 10;
const wrap = (w: number, h: number, body: string, defs = '') =>
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${defs ? `<defs>${defs}</defs>` : ''}${body}</svg>`;

// Jagged line from (x0,y0) to (x1,y1) by midpoint displacement, for bolts and cracks
function jag(rand: () => number, x0: number, y0: number, x1: number, y1: number, disp: number, detail: number): [number, number][] {
    if (disp < detail) return [
        [x0, y0],
        [x1, y1],
    ];
    const mx = (x0 + x1) / 2 + (rand() - 0.5) * disp;
    const my = (y0 + y1) / 2 + (rand() - 0.5) * disp * 0.35;
    return [...jag(rand, x0, y0, mx, my, disp / 2, detail), ...jag(rand, mx, my, x1, y1, disp / 2, detail).slice(1)];
}

const toPath = (pts: [number, number][]) => `M${pts.map(([x, y]) => `${r1(x)} ${r1(y)}`).join('L')}`;

const glowDef = (id: string, color: string, a: number) =>
    `<radialGradient id="${id}" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="${color}" stop-opacity="${a}"/><stop offset="100%" stop-color="${color}" stop-opacity="0"/></radialGradient>`;

const noiseDef = (id: string, freq: number) =>
    `<filter id="${id}" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="${freq}" numOctaves="3" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter>`;

function draw(pattern: PatternId, p: Palette, w: number, h: number): string {
    const rand = rng(`${pattern}:${w}x${h}`);
    const ink = p.text;
    const acc = p.accent;
    const cell = p.vs[0];

    switch (pattern) {
        case 'hex': {
            const r = 34;
            const dx = r * 1.5;
            const dy = r * Math.sqrt(3);
            let d = '';
            for (let col = -1; col * dx < w + r; col++) {
                for (let row = -1; row * dy < h + dy; row++) {
                    const cx = col * dx;
                    const cy = row * dy + (col % 2 ? dy / 2 : 0);
                    const pts = Array.from({ length: 6 }, (_, i) => {
                        const a = (Math.PI / 3) * i;
                        return `${r1(cx + r * Math.cos(a))} ${r1(cy + r * Math.sin(a))}`;
                    });
                    d += `M${pts.join('L')}Z`;
                }
            }
            return wrap(w, h, `<path d="${d}" fill="none" stroke="${ink}" stroke-opacity="0.07" stroke-width="1.5"/><rect x="${w * 0.3}" y="${-h * 0.25}" width="${w}" height="${w}" fill="url(#g)"/>`, glowDef('g', acc, 0.16));
        }

        case 'circuit': {
            const step = 54;
            let lines = '';
            let pads = '';
            for (let i = 0; i < 46; i++) {
                let x = Math.round((rand() * w) / step) * step;
                let y = Math.round((rand() * h) / step) * step;
                let d = `M${x} ${y}`;
                const segs = 2 + Math.floor(rand() * 3);
                pads += `<circle cx="${x}" cy="${y}" r="6" fill="${acc}" fill-opacity="0.5"/>`;
                for (let s = 0; s < segs; s++) {
                    const len = step * (1 + Math.floor(rand() * 4));
                    if (s % 2 === 0) x += rand() > 0.5 ? len : -len;
                    else y += rand() > 0.5 ? len : -len;
                    d += `L${x} ${y}`;
                }
                lines += `<path d="${d}" fill="none" stroke="${acc}" stroke-opacity="0.22" stroke-width="3" stroke-linejoin="round"/>`;
                pads += `<rect x="${x - 9}" y="${y - 9}" width="18" height="18" rx="3" fill="none" stroke="${acc}" stroke-opacity="0.45" stroke-width="2.5"/>`;
            }
            const chips = Array.from({ length: 4 }, () => {
                const cw = 90 + rand() * 80;
                return `<rect x="${r1(rand() * (w - cw))}" y="${r1(rand() * (h - cw))}" width="${r1(cw)}" height="${r1(cw * 0.6)}" rx="8" fill="${acc}" fill-opacity="0.05" stroke="${acc}" stroke-opacity="0.25" stroke-width="2"/>`;
            }).join('');
            return wrap(w, h, lines + chips + pads);
        }

        case 'waves': {
            let body = `<rect x="${-w * 0.2}" y="${-h * 0.3}" width="${w * 1.4}" height="${w * 1.4}" fill="url(#g)"/>`;
            const n = Math.round(h / 95);
            for (let i = 0; i < n; i++) {
                const y = (i + 0.5) * (h / n);
                const amp = 28 + rand() * 30;
                const len = w / 2;
                const ph = rand() * len;
                body += `<path d="M${-ph} ${r1(y)} q${len / 2} ${r1(amp * 2)} ${len} 0 t${len} 0 t${len} 0 t${len} 0" fill="none" stroke="${acc}" stroke-opacity="${r1(0.08 + (i % 3) * 0.05)}" stroke-width="${i % 3 === 0 ? 3 : 2}"/>`;
            }
            return wrap(w, h, body + `<rect width="${w}" height="${h}" filter="url(#n)" opacity="0.08"/>`, glowDef('g', acc, 0.18) + noiseDef('n', 0.7));
        }

        case 'topo': {
            let body = '';
            const centers = [
                [w * 0.82, h * 0.16, 9],
                [w * 0.1, h * 0.78, 8],
            ];
            for (const [cx, cy, rings] of centers) {
                const ph = rand() * 6;
                for (let k = 1; k <= rings; k++) {
                    const R = k * 58;
                    const pts: string[] = [];
                    for (let a = 0; a <= 64; a++) {
                        const t = (a / 64) * Math.PI * 2;
                        const rr = R * (1 + 0.12 * Math.sin(3 * t + ph + k * 0.3) + 0.06 * Math.sin(5 * t + ph * 2));
                        pts.push(`${r1(cx + rr * Math.cos(t))} ${r1(cy + rr * Math.sin(t))}`);
                    }
                    body += `<path d="M${pts.join('L')}Z" fill="none" stroke="${acc}" stroke-opacity="${k % 3 === 0 ? 0.24 : 0.12}" stroke-width="${k % 3 === 0 ? 3 : 2}"/>`;
                }
            }
            return wrap(w, h, body);
        }

        case 'grain': {
            const body =
                `<rect x="${w * 0.25}" y="${-w * 0.55}" width="${w * 1.3}" height="${w * 1.3}" fill="url(#g)"/>` +
                `<rect x="${-w * 0.6}" y="${h - w * 0.55}" width="${w * 1.1}" height="${w * 1.1}" fill="url(#g2)"/>` +
                `<rect width="${w}" height="${h}" filter="url(#n)" opacity="0.16"/>`;
            return wrap(w, h, body, glowDef('g', acc, 0.34) + glowDef('g2', cell, 0.16) + noiseDef('n', 0.85));
        }

        case 'stars': {
            let body = `<rect x="${-w * 0.2}" y="${-w * 0.4}" width="${w * 1.4}" height="${w * 1.2}" fill="url(#g)"/>`;
            for (let i = 0; i < 70; i++) {
                const x = rand() * w;
                const y = rand() * h;
                const s = 2 + rand() * 4;
                body += `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(s / 2)}" fill="${i % 3 ? ink : acc}" fill-opacity="${r1(0.15 + rand() * 0.35)}"/>`;
            }
            for (let i = 0; i < 9; i++) {
                const x = rand() * w;
                const y = rand() * h;
                const s = 14 + rand() * 18;
                body += `<path d="M${r1(x)} ${r1(y - s)} Q${r1(x)} ${r1(y)} ${r1(x + s)} ${r1(y)} Q${r1(x)} ${r1(y)} ${r1(x)} ${r1(y + s)} Q${r1(x)} ${r1(y)} ${r1(x - s)} ${r1(y)} Q${r1(x)} ${r1(y)} ${r1(x)} ${r1(y - s)}Z" fill="${acc}" fill-opacity="0.45"/>`;
            }
            return wrap(w, h, body, glowDef('g', acc, 0.22));
        }

        case 'blueprint': {
            const minor = 36;
            let d1 = '';
            let d2 = '';
            for (let x = 0; x <= w; x += minor) {
                if (x % (minor * 5) === 0) d2 += `M${x} 0V${h}`;
                else d1 += `M${x} 0V${h}`;
            }
            for (let y = 0; y <= h; y += minor) {
                if (y % (minor * 5) === 0) d2 += `M0 ${y}H${w}`;
                else d1 += `M0 ${y}H${w}`;
            }
            const guides = `<path d="M0 ${r1(h * 0.18)}H${w}M0 ${r1(h * 0.62)}H${w}M${r1(w * 0.12)} 0V${h}M${r1(w * 0.88)} 0V${h}" stroke="${acc}" stroke-opacity="0.3" stroke-width="2" stroke-dasharray="14 10"/>`;
            const marks = [
                [w * 0.12, h * 0.18],
                [w * 0.88, h * 0.18],
                [w * 0.12, h * 0.62],
                [w * 0.88, h * 0.62],
            ]
                .map(([x, y]) => `<circle cx="${r1(x)}" cy="${r1(y)}" r="16" fill="none" stroke="${acc}" stroke-opacity="0.5" stroke-width="2"/><path d="M${r1(x - 26)} ${r1(y)}H${r1(x + 26)}M${r1(x)} ${r1(y - 26)}V${r1(y + 26)}" stroke="${acc}" stroke-opacity="0.5" stroke-width="2"/>`)
                .join('');
            return wrap(w, h, `<path d="${d1}" stroke="${acc}" stroke-opacity="0.07" stroke-width="1.2"/><path d="${d2}" stroke="${acc}" stroke-opacity="0.16" stroke-width="2"/>${guides}${marks}`);
        }

        case 'pixels': {
            const s = 24;
            let d = '';
            for (let y = 0; y < h; y += s * 2) for (let x = 0; x < w; x += s * 2) d += `M${x} ${y}h${s}v${s}h-${s}ZM${x + s} ${y + s}h${s}v${s}h-${s}Z`;
            let sparks = '';
            for (let i = 0; i < 26; i++) {
                const x = Math.floor((rand() * w) / s) * s;
                const y = Math.floor((rand() * h) / s) * s;
                sparks += `<rect x="${x}" y="${y}" width="${s}" height="${s}" fill="${i % 2 ? acc : '#E879F9'}" fill-opacity="${r1(0.18 + rand() * 0.3)}"/>`;
            }
            return wrap(w, h, `<path d="${d}" fill="${ink}" fill-opacity="0.05"/>${sparks}`);
        }

        case 'neural': {
            const nodes = Array.from({ length: 44 }, () => [rand() * w, rand() * h] as const);
            let links = '';
            for (let i = 0; i < nodes.length; i++) {
                for (let j = i + 1; j < nodes.length; j++) {
                    const dist = Math.hypot(nodes[i][0] - nodes[j][0], nodes[i][1] - nodes[j][1]);
                    if (dist < 250) links += `M${r1(nodes[i][0])} ${r1(nodes[i][1])}L${r1(nodes[j][0])} ${r1(nodes[j][1])}`;
                }
            }
            const dots = nodes.map(([x, y], i) => `<circle cx="${r1(x)}" cy="${r1(y)}" r="${i % 5 === 0 ? 9 : 5}" fill="${acc}" fill-opacity="${i % 5 === 0 ? 0.7 : 0.45}"/>`).join('');
            return wrap(w, h, `<rect x="${w * 0.1}" y="${h * 0.05}" width="${w * 0.8}" height="${w * 0.8}" fill="url(#g)"/><path d="${links}" stroke="${acc}" stroke-opacity="0.16" stroke-width="2"/>${dots}`, glowDef('g', acc, 0.16));
        }

        case 'ronin': {
            const body =
                `<circle cx="${w / 2}" cy="${r1(h * 0.27)}" r="${r1(w * 0.3)}" fill="${acc}" fill-opacity="0.2"/>` +
                `<circle cx="${w / 2}" cy="${r1(h * 0.27)}" r="${r1(w * 0.45)}" fill="url(#g)"/>` +
                `<path d="M${-w * 0.1} ${r1(h * 0.78)}L${r1(w * 1.1)} ${r1(h * 0.02)}" stroke="${acc}" stroke-opacity="0.75" stroke-width="9" stroke-linecap="round"/>` +
                `<path d="M${-w * 0.05} ${r1(h * 0.81)}L${r1(w * 1.15)} ${r1(h * 0.05)}" stroke="${acc}" stroke-opacity="0.35" stroke-width="3" stroke-linecap="round"/>` +
                `<rect width="${w}" height="${h}" filter="url(#n)" opacity="0.14"/>`;
            return wrap(w, h, body, glowDef('g', acc, 0.18) + noiseDef('n', 0.9));
        }

        case 'burst': {
            const cx = w / 2;
            const cy = h * 0.3;
            const R = Math.hypot(w, h);
            let rays = '';
            for (let i = 0; i < 84; i++) {
                const a = (i / 84) * Math.PI * 2 + rand() * 0.03;
                const spread = 0.004 + rand() * 0.012;
                const inner = 120 + rand() * 120;
                const x1 = cx + Math.cos(a - spread) * R;
                const y1 = cy + Math.sin(a - spread) * R;
                const x2 = cx + Math.cos(a + spread) * R;
                const y2 = cy + Math.sin(a + spread) * R;
                rays += `M${r1(cx + Math.cos(a) * inner)} ${r1(cy + Math.sin(a) * inner)}L${r1(x1)} ${r1(y1)}L${r1(x2)} ${r1(y2)}Z`;
            }
            const defs = `<radialGradient id="rg" cx="${cx}" cy="${r1(cy)}" r="${r1(R * 0.75)}" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="${cell}" stop-opacity="0"/><stop offset="35%" stop-color="${cell}" stop-opacity="0.3"/><stop offset="100%" stop-color="${cell}" stop-opacity="0.55"/></radialGradient>${glowDef('g', acc, 0.22)}`;
            return wrap(w, h, `<path d="${rays}" fill="url(#rg)"/><circle cx="${cx}" cy="${r1(cy)}" r="${r1(w * 0.4)}" fill="url(#g)"/>`, defs);
        }

        case 'hud': {
            const cx = w / 2;
            const cy = h * 0.42;
            const cyan = '#22D3EE';
            let ticks = '';
            for (let i = 0; i < 72; i++) {
                const a = (i / 72) * Math.PI * 2;
                const r0 = 452;
                const r2 = i % 6 === 0 ? 488 : 470;
                ticks += `M${r1(cx + Math.cos(a) * r0)} ${r1(cy + Math.sin(a) * r0)}L${r1(cx + Math.cos(a) * r2)} ${r1(cy + Math.sin(a) * r2)}`;
            }
            const arc = (r: number, a0: number, a1: number) => {
                const p = (a: number) => `${r1(cx + Math.cos(a) * r)} ${r1(cy + Math.sin(a) * r)}`;
                return `M${p(a0)}A${r} ${r} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${p(a1)}`;
            };
            const body =
                `<circle cx="${cx}" cy="${r1(cy)}" r="${r1(w * 0.55)}" fill="url(#g)"/>` +
                `<circle cx="${cx}" cy="${r1(cy)}" r="300" fill="none" stroke="${cyan}" stroke-opacity="0.4" stroke-width="2.5" stroke-dasharray="26 12"/>` +
                `<circle cx="${cx}" cy="${r1(cy)}" r="380" fill="none" stroke="${cyan}" stroke-opacity="0.22" stroke-width="1.5"/>` +
                `<circle cx="${cx}" cy="${r1(cy)}" r="236" fill="none" stroke="${cyan}" stroke-opacity="0.3" stroke-width="5" stroke-dasharray="3 14"/>` +
                `<path d="${arc(420, -2.6, -1.2)}${arc(420, 0.4, 1.5)}${arc(420, 2.2, 2.9)}" fill="none" stroke="${cyan}" stroke-opacity="0.55" stroke-width="6" stroke-linecap="round"/>` +
                `<path d="${ticks}" stroke="${cyan}" stroke-opacity="0.35" stroke-width="2"/>` +
                `<path d="M${cx} ${r1(cy - 540)}V${r1(cy - 500)}M${cx} ${r1(cy + 500)}V${r1(cy + 540)}M${cx - 540} ${r1(cy)}H${cx - 500}M${cx + 500} ${r1(cy)}H${cx + 540}" stroke="${cyan}" stroke-opacity="0.6" stroke-width="3"/>`;
            return wrap(w, h, body, glowDef('g', cyan, 0.2));
        }

        case 'web': {
            const cx = w * 0.92;
            const cy = h * 0.06;
            const spokes = 16;
            const R = Math.hypot(w, h) * 0.9;
            let d = '';
            const angles = Array.from({ length: spokes }, (_, i) => (i / spokes) * Math.PI * 2 + 0.1);
            for (const a of angles) d += `M${r1(cx)} ${r1(cy)}L${r1(cx + Math.cos(a) * R)} ${r1(cy + Math.sin(a) * R)}`;
            for (let k = 1; k <= 14; k++) {
                const r = k * k * 7 + k * 46;
                for (let i = 0; i < spokes; i++) {
                    const a0 = angles[i];
                    const a1 = angles[(i + 1) % spokes] + (i === spokes - 1 ? Math.PI * 2 : 0);
                    const p0 = [cx + Math.cos(a0) * r, cy + Math.sin(a0) * r];
                    const p1 = [cx + Math.cos(a1) * r, cy + Math.sin(a1) * r];
                    const am = (a0 + a1) / 2;
                    const sag = r * 0.86;
                    d += `M${r1(p0[0])} ${r1(p0[1])}Q${r1(cx + Math.cos(am) * sag)} ${r1(cy + Math.sin(am) * sag)} ${r1(p1[0])} ${r1(p1[1])}`;
                }
            }
            return wrap(w, h, `<path d="${d}" fill="none" stroke="${acc}" stroke-opacity="0.26" stroke-width="2"/>`);
        }

        case 'spotlight': {
            const body =
                `<path d="M${r1(w * 0.18)} ${h}L${r1(w * 0.02)} ${r1(-h * 0.05)}L${r1(w * 0.86)} ${r1(-h * 0.05)}Z" fill="url(#beam)" filter="url(#b)"/>` +
                `<ellipse cx="${r1(w * 0.46)}" cy="${r1(h * 0.1)}" rx="${r1(w * 0.3)}" ry="${r1(w * 0.16)}" fill="${acc}" fill-opacity="0.16" filter="url(#b)"/>` +
                `<path d="${Array.from({ length: 70 }, () => {
                    const x = rand() * w * 1.2;
                    const y = rand() * h;
                    const l = 30 + rand() * 60;
                    return `M${r1(x)} ${r1(y)}l${r1(-l * 0.25)} ${r1(l)}`;
                }).join('')}" stroke="${ink}" stroke-opacity="0.08" stroke-width="2"/>` +
                `<rect width="${w}" height="${h}" filter="url(#n)" opacity="0.1"/>`;
            const defs =
                `<linearGradient id="beam" x1="0" y1="1" x2="0" y2="0"><stop offset="0%" stop-color="${acc}" stop-opacity="0.02"/><stop offset="100%" stop-color="${acc}" stop-opacity="0.22"/></linearGradient>` +
                `<filter id="b" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="30"/></filter>` +
                noiseDef('n', 0.9);
            return wrap(w, h, body, defs);
        }

        case 'rain': {
            const cw = 22;
            const ch = 26;
            let body = '';
            for (let x = 6; x < w; x += cw + 8) {
                const streams = 1 + Math.floor(rand() * 2);
                for (let s = 0; s < streams; s++) {
                    const len = 5 + Math.floor(rand() * 16);
                    const y0 = Math.floor(rand() * (h / ch)) * ch - ch * 4;
                    for (let k = 0; k < len; k++) {
                        const fade = (k + 1) / len;
                        const head = k === len - 1;
                        const gw = head ? cw : cw * (0.45 + rand() * 0.55);
                        body += `<rect x="${x + r1((cw - gw) / 2)}" y="${y0 + k * ch}" width="${r1(gw)}" height="${ch - 8}" rx="3" fill="${head ? '#D1FAE5' : acc}" fill-opacity="${r1(head ? 0.55 : fade * 0.3)}"/>`;
                    }
                }
            }
            return wrap(w, h, body);
        }

        case 'moon': {
            const mx = w * 0.78;
            const my = h * 0.14;
            const R = w * 0.16;
            const body =
                `<circle cx="${r1(mx)}" cy="${r1(my)}" r="${r1(R * 3)}" fill="url(#g)"/>` +
                `<circle cx="${r1(mx)}" cy="${r1(my)}" r="${r1(R)}" fill="#FDE2E2" fill-opacity="0.16"/>` +
                `<circle cx="${r1(mx - R * 0.3)}" cy="${r1(my - R * 0.2)}" r="${r1(R * 0.2)}" fill="#FDE2E2" fill-opacity="0.06"/>` +
                `<circle cx="${r1(mx + R * 0.35)}" cy="${r1(my + R * 0.25)}" r="${r1(R * 0.14)}" fill="#FDE2E2" fill-opacity="0.07"/>` +
                `<ellipse cx="${r1(w * 0.3)}" cy="${r1(h * 0.24)}" rx="${r1(w * 0.4)}" ry="40" fill="${ink}" fill-opacity="0.05" filter="url(#b)"/>` +
                `<rect width="${w}" height="${h}" filter="url(#n)" opacity="0.1"/>`;
            return wrap(w, h, body, glowDef('g', acc, 0.22) + `<filter id="b"><feGaussianBlur stdDeviation="20"/></filter>` + noiseDef('n', 0.85));
        }

        case 'lightning': {
            // storm clouds along the top, two forked bolts on the right, fine rain
            const bolt = (x0: number, y0: number, x1: number, y1: number, disp: number, branches: number) => {
                const main = jag(rand, x0, y0, x1, y1, disp, 10);
                const d = toPath(main);
                let thin = '';
                for (let b = 0; b < branches; b++) {
                    const [bx, by] = main[Math.floor(main.length * (0.2 + rand() * 0.55))];
                    const len = 140 + rand() * 220;
                    const ang = Math.PI / 2 + (rand() > 0.5 ? 1 : -1) * (0.5 + rand() * 0.6);
                    thin += toPath(jag(rand, bx, by, bx + Math.cos(ang) * len, by + Math.sin(ang) * len, disp * 0.45, 8));
                }
                return { d, thin };
            };
            const a = bolt(w * 0.86, -30, w * 0.64, h * 0.56, 190, 4);
            const b = bolt(w * 0.16, -30, w * 0.04, h * 0.3, 120, 2);
            let clouds = '';
            for (let i = 0; i < 14; i++) {
                clouds += `<ellipse cx="${r1(rand() * w)}" cy="${r1(rand() * h * 0.12)}" rx="${r1(140 + rand() * 200)}" ry="${r1(50 + rand() * 60)}" fill="${ink}" fill-opacity="${r1(0.05 + rand() * 0.06)}"/>`;
            }
            let rain = '';
            for (let i = 0; i < 90; i++) {
                const x = rand() * w * 1.2;
                const y = rand() * h;
                const l = 24 + rand() * 40;
                rain += `M${r1(x)} ${r1(y)}l${r1(-l * 0.22)} ${r1(l)}`;
            }
            const strokes = (d: string, k: number) =>
                `<path d="${d}" fill="none" stroke="${acc}" stroke-opacity="${0.55 * k}" stroke-width="${r1(26 * k)}" stroke-linejoin="round" stroke-linecap="round" filter="url(#b)"/>` +
                `<path d="${d}" fill="none" stroke="${acc}" stroke-opacity="${0.6 * k}" stroke-width="${r1(9 * k)}" stroke-linejoin="round" stroke-linecap="round"/>` +
                `<path d="${d}" fill="none" stroke="#F0F9FF" stroke-opacity="${0.9 * k}" stroke-width="${r1(3.5 * k)}" stroke-linejoin="round" stroke-linecap="round"/>`;
            const body =
                `<rect x="${-w * 0.2}" y="${-h * 0.25}" width="${w * 1.4}" height="${h * 0.6}" fill="url(#g)"/>` +
                `<g filter="url(#cb)">${clouds}</g>` +
                `<path d="${rain}" stroke="${ink}" stroke-opacity="0.07" stroke-width="2"/>` +
                strokes(a.d, 1) +
                strokes(a.thin, 0.55) +
                strokes(b.d, 0.6) +
                strokes(b.thin, 0.35) +
                `<rect width="${w}" height="${h}" filter="url(#n)" opacity="0.08"/>`;
            const defs = glowDef('g', acc, 0.2) + `<filter id="b" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="14"/></filter><filter id="cb" x="-30%" y="-80%" width="160%" height="260%"><feGaussianBlur stdDeviation="36"/></filter>` + noiseDef('n', 0.9);
            return wrap(w, h, body, defs);
        }

        case 'speed': {
            // motion streaks racing left, a few sparks of lightning
            let streaks = '';
            for (let i = 0; i < 70; i++) {
                const y = rand() * h * 1.1 - h * 0.05;
                const len = 220 + rand() * 760;
                const x = rand() * (w + 200) - len * 0.4;
                const t = 2 + rand() * (i % 7 === 0 ? 12 : 5);
                const grad = i % 5 === 0 ? 'sw' : i % 3 === 0 ? 'sc' : 'sa';
                streaks += `<rect x="${r1(x)}" y="${r1(y)}" width="${r1(len)}" height="${r1(t)}" rx="${r1(t / 2)}" fill="url(#${grad})" fill-opacity="${r1(0.25 + rand() * 0.5)}"/>`;
            }
            let sparks = '';
            for (let i = 0; i < 4; i++) {
                const x0 = w * (0.55 + rand() * 0.4);
                const y0 = h * (0.08 + i * 0.24 + rand() * 0.06);
                const pts = jag(rand, x0, y0, x0 - 160 - rand() * 120, y0 + 60 + rand() * 60, 60, 8);
                sparks += `<path d="${toPath(pts)}" fill="none" stroke="${acc}" stroke-opacity="0.55" stroke-width="10" stroke-linejoin="round" filter="url(#b)"/><path d="${toPath(pts)}" fill="none" stroke="#FFFBEB" stroke-opacity="0.85" stroke-width="3" stroke-linejoin="round"/>`;
            }
            const stop = (id: string, c: string) =>
                `<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="${c}" stop-opacity="0"/><stop offset="70%" stop-color="${c}" stop-opacity="0.9"/><stop offset="100%" stop-color="${c}" stop-opacity="0"/></linearGradient>`;
            const body =
                `<rect x="${-w * 0.5}" y="${h * 0.1}" width="${w * 1.3}" height="${w * 1.3}" fill="url(#g)"/>` +
                `<g transform="rotate(-9 ${w / 2} ${h / 2})">${streaks}</g>` +
                sparks;
            const defs = stop('sa', acc) + stop('sc', cell) + stop('sw', '#FFF7ED') + glowDef('g', '#EF4444', 0.32) + `<filter id="b" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="8"/></filter>`;
            return wrap(w, h, body, defs);
        }

        case 'gamma': {
            // a ground smash at the bottom: shockwave rings, short glowing cracks, rising sparks
            const ix = w * 0.5;
            const iy = h * 1.03;
            let rings = '';
            for (let k = 1; k <= 6; k++) {
                const rx = w * 0.17 * k;
                rings += `<ellipse cx="${r1(ix)}" cy="${r1(iy)}" rx="${r1(rx)}" ry="${r1(rx * 0.3)}" fill="none" stroke="${acc}" stroke-opacity="${r1(0.6 - k * 0.08)}" stroke-width="${r1(9 - k)}"/>`;
            }
            let cracks = '';
            for (let i = 0; i < 14; i++) {
                const ang = Math.PI + (i / 13) * Math.PI + (rand() - 0.5) * 0.12;
                const len = h * (0.1 + rand() * 0.16);
                const pts = jag(rand, ix, iy, ix + Math.cos(ang) * len * 1.6, iy + Math.sin(ang) * len, 50, 14);
                cracks += toPath(pts);
            }
            let sparks = '';
            for (let i = 0; i < 60; i++) {
                const x = rand() * w;
                const y = h * (0.35 + Math.pow(rand(), 0.6) * 0.65);
                const r = 1.5 + rand() * 4;
                sparks += `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r)}" fill="${i % 4 ? acc : '#ECFCCB'}" fill-opacity="${r1(0.25 + rand() * 0.55)}"/>`;
            }
            let debris = '';
            for (let i = 0; i < 22; i++) {
                const x = ix + (rand() - 0.5) * w * 1.1;
                const y = h * (0.72 + rand() * 0.26);
                const sz = 8 + rand() * 20;
                debris += `<rect x="${r1(x)}" y="${r1(y)}" width="${r1(sz)}" height="${r1(sz * (0.5 + rand()))}" transform="rotate(${Math.round(rand() * 90)} ${r1(x)} ${r1(y)})" fill="${ink}" fill-opacity="${r1(0.06 + rand() * 0.12)}"/>`;
            }
            const body =
                `<rect x="${-w * 0.25}" y="${r1(h * 0.3)}" width="${w * 1.5}" height="${w * 1.5}" fill="url(#g)"/>` +
                `<circle cx="${r1(w * 0.92)}" cy="${r1(h * 0.04)}" r="${r1(w * 0.55)}" fill="url(#g2)"/>` +
                `<g filter="url(#b)">${rings}</g>` +
                rings +
                `<path d="${cracks}" fill="none" stroke="${acc}" stroke-opacity="0.8" stroke-width="20" stroke-linejoin="miter" filter="url(#b)"/>` +
                `<path d="${cracks}" fill="none" stroke="#020A05" stroke-opacity="0.9" stroke-width="7" stroke-linejoin="miter"/>` +
                `<path d="${cracks}" fill="none" stroke="#ECFCCB" stroke-opacity="0.9" stroke-width="2.5" stroke-linejoin="miter"/>` +
                debris +
                `<g filter="url(#s)">${sparks}</g>` +
                sparks +
                `<rect width="${w}" height="${h}" filter="url(#n)" opacity="0.12"/>`;
            const defs =
                glowDef('g', acc, 0.32) +
                glowDef('g2', p.vs[1], 0.2) +
                `<filter id="b" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="10"/></filter><filter id="s" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="4"/></filter>` +
                noiseDef('n', 0.85);
            return wrap(w, h, body, defs);
        }

        case 'sigil': {
            // two rotating spell circles, one big in the top right, one small at the bottom left
            const sigil = (cx: number, cy: number, R: number, rot: number) => {
                const pt = (r: number, a: number) => `${r1(cx + Math.cos(a) * r)} ${r1(cy + Math.sin(a) * r)}`;
                const poly = (r: number, n: number, off: number) =>
                    `M${Array.from({ length: n }, (_, i) => pt(r, off + (i / n) * Math.PI * 2)).join('L')}Z`;
                let d = '';
                d += poly(R * 0.88, 4, rot) + poly(R * 0.88, 4, rot + Math.PI / 4);
                d += poly(R * 0.6, 3, rot - Math.PI / 2) + poly(R * 0.6, 3, rot + Math.PI / 2);
                for (let i = 0; i < 12; i++) {
                    const a = rot + (i / 12) * Math.PI * 2;
                    d += `M${pt(R * 0.3, a)}L${pt(R * 0.6, a)}`;
                }
                let runes = '';
                for (let i = 0; i < 40; i++) {
                    const a = rot + (i / 40) * Math.PI * 2;
                    runes += i % 4 === 0 ? `M${pt(R * 0.935, a)}L${pt(R * 0.995, a)}` : `M${pt(R * 0.95, a - 0.025)}L${pt(R * 0.98, a)}L${pt(R * 0.95, a + 0.025)}`;
                }
                let nodes = '';
                for (let i = 0; i < 8; i++) nodes += `<circle cx="${r1(cx + Math.cos(rot + (i / 8) * Math.PI * 2) * R * 0.88)}" cy="${r1(cy + Math.sin(rot + (i / 8) * Math.PI * 2) * R * 0.88)}" r="${r1(R * 0.035)}" fill="${acc}" fill-opacity="0.8"/>`;
                const rings = [1, 0.92, 0.62, 0.3, 0.16].map((k) => `<circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r1(R * k)}" fill="none"/>`).join('');
                const art = `<g stroke="${acc}" fill="none" stroke-linejoin="round">${rings}<path d="${d}"/><path d="${runes}"/></g>`;
                return (
                    `<circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r1(R * 1.25)}" fill="url(#g)"/>` +
                    `<g stroke-width="10" stroke-opacity="0.45" filter="url(#b)">${art}</g>` +
                    `<g stroke-width="2.5" stroke-opacity="0.8">${art}</g>` +
                    nodes
                );
            };
            let sparks = '';
            for (let i = 0; i < 46; i++) {
                const a = rand() * Math.PI * 2;
                const d = w * (0.3 + rand() * 0.45);
                sparks += `<circle cx="${r1(w * 0.86 + Math.cos(a) * d)}" cy="${r1(h * 0.16 + Math.sin(a) * d)}" r="${r1(1.5 + rand() * 3.5)}" fill="${i % 3 ? acc : '#FFF7ED'}" fill-opacity="${r1(0.3 + rand() * 0.5)}"/>`;
            }
            const body = sigil(w * 0.86, h * 0.16, w * 0.42, 0.21) + sigil(w * 0.06, h * 0.9, w * 0.22, 0.5) + sparks;
            const defs = glowDef('g', acc, 0.2) + `<filter id="b" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="9"/></filter>`;
            return wrap(w, h, body, defs);
        }

        case 'cosmic': {
            // nebula clouds, a dense starfield and a ringed planet in the lower left
            const nebula = [
                [w * 0.85, h * 0.12, w * 0.55, w * 0.32, '#D946EF', 0.32],
                [w * 0.55, h * 0.3, w * 0.5, w * 0.22, '#6366F1', 0.26],
                [w * 0.1, h * 0.45, w * 0.45, w * 0.3, cell, 0.18],
                [w * 0.95, h * 0.7, w * 0.4, w * 0.25, '#22D3EE', 0.1],
            ]
                .map(([x, y, rx, ry, c, o]) => `<ellipse cx="${r1(x as number)}" cy="${r1(y as number)}" rx="${r1(rx as number)}" ry="${r1(ry as number)}" fill="${c}" fill-opacity="${o}"/>`)
                .join('');
            let stars = '';
            for (let i = 0; i < 220; i++) {
                stars += `<circle cx="${r1(rand() * w)}" cy="${r1(rand() * h)}" r="${r1(0.8 + rand() * rand() * 2.6)}" fill="#FFFFFF" fill-opacity="${r1(0.2 + rand() * 0.7)}"/>`;
            }
            let sparkles = '';
            for (let i = 0; i < 10; i++) {
                const x = rand() * w;
                const y = rand() * h;
                const s = 10 + rand() * 20;
                sparkles += `<path d="M${r1(x)} ${r1(y - s)}Q${r1(x)} ${r1(y)} ${r1(x + s)} ${r1(y)}Q${r1(x)} ${r1(y)} ${r1(x)} ${r1(y + s)}Q${r1(x)} ${r1(y)} ${r1(x - s)} ${r1(y)}Q${r1(x)} ${r1(y)} ${r1(x)} ${r1(y - s)}Z" fill="${i % 3 ? '#FFFFFF' : acc}" fill-opacity="0.8"/>`;
            }
            const px = w * 0.1;
            const py = h * 0.93;
            const pr = w * 0.2;
            const ring = (front: boolean) =>
                `<g transform="rotate(-16 ${r1(px)} ${r1(py)})"><path d="M${r1(px - pr * 1.9)} ${r1(py)}A${r1(pr * 1.9)} ${r1(pr * 0.42)} 0 0 ${front ? 0 : 1} ${r1(px + pr * 1.9)} ${r1(py)}" fill="none" stroke="${acc}" stroke-opacity="${front ? 0.75 : 0.35}" stroke-width="10"/><path d="M${r1(px - pr * 1.6)} ${r1(py)}A${r1(pr * 1.6)} ${r1(pr * 0.34)} 0 0 ${front ? 0 : 1} ${r1(px + pr * 1.6)} ${r1(py)}" fill="none" stroke="${acc}" stroke-opacity="${front ? 0.4 : 0.2}" stroke-width="4"/></g>`;
            const body =
                `<g filter="url(#nb)">${nebula}</g>` +
                stars +
                sparkles +
                `<path d="M${r1(w * 0.2)} ${r1(h * 0.06)}l${r1(w * 0.22)} ${r1(h * 0.05)}" stroke="url(#sh)" stroke-width="3" stroke-linecap="round"/>` +
                ring(false) +
                `<circle cx="${r1(px)}" cy="${r1(py)}" r="${r1(pr)}" fill="url(#pl)"/>` +
                ring(true);
            const defs =
                `<filter id="nb" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="70"/></filter>` +
                `<linearGradient id="pl" x1="0.2" y1="0" x2="0.8" y2="1"><stop offset="0%" stop-color="${cell}"/><stop offset="55%" stop-color="#4C1D95"/><stop offset="100%" stop-color="#0B0618"/></linearGradient>` +
                `<linearGradient id="sh" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#FFFFFF" stop-opacity="0"/><stop offset="100%" stop-color="#FFFFFF" stop-opacity="0.9"/></linearGradient>`;
            return wrap(w, h, body, defs);
        }

        case 'halftone': {
            // comic print: halftone dots in two corners, an action burst, a panel frame
            const step = 26;
            let dots = '';
            const corners = [
                [0, 0],
                [w, h],
            ];
            for (let y = step / 2; y < h; y += step) {
                for (let x = (Math.round(y / step) % 2) * (step / 2) + step / 2; x < w; x += step) {
                    const near = Math.min(...corners.map(([cx, cy]) => Math.hypot(x - cx, y - cy))) / (w * 0.75);
                    const r = (1 - near) * step * 0.48;
                    if (r > 1.2) dots += `M${r1(x - r)} ${r1(y)}a${r1(r)} ${r1(r)} 0 1 0 ${r1(r * 2)} 0a${r1(r)} ${r1(r)} 0 1 0 ${r1(-r * 2)} 0Z`;
                }
            }
            const burst = (cx: number, cy: number, R: number, n: number) =>
                `M${Array.from({ length: n * 2 }, (_, i) => {
                    const a = (i / (n * 2)) * Math.PI * 2;
                    const rr = i % 2 ? R * (0.58 + rand() * 0.08) : R * (0.92 + rand() * 0.16);
                    return `${r1(cx + Math.cos(a) * rr)} ${r1(cy + Math.sin(a) * rr)}`;
                }).join('L')}Z`;
            let lines = '';
            for (let i = 0; i < 28; i++) {
                const a = (i / 28) * Math.PI * 2 + rand() * 0.1;
                const r0 = w * 0.28;
                const r2 = w * (0.4 + rand() * 0.3);
                lines += `M${r1(w * 0.92 + Math.cos(a) * r0)} ${r1(h * 0.07 + Math.sin(a) * r0)}L${r1(w * 0.92 + Math.cos(a) * r2)} ${r1(h * 0.07 + Math.sin(a) * r2)}`;
            }
            const inkC = '#1A0404';
            const body =
                `<path d="${dots}" fill="${inkC}" fill-opacity="0.3"/>` +
                `<path d="${lines}" stroke="${acc}" stroke-opacity="0.35" stroke-width="5" stroke-linecap="round"/>` +
                `<path d="${burst(w * 0.92, h * 0.07, w * 0.24, 14)}" fill="${acc}" fill-opacity="0.9" stroke="${inkC}" stroke-width="9" stroke-linejoin="round"/>` +
                `<path d="${burst(w * 0.92, h * 0.07, w * 0.12, 11)}" fill="#FFFBEB" fill-opacity="0.85" stroke="${inkC}" stroke-width="6" stroke-linejoin="round"/>` +
                `<path d="${burst(w * 0.01, h * 0.95, w * 0.13, 10)}" fill="#38BDF8" fill-opacity="0.75" stroke="${inkC}" stroke-width="7" stroke-linejoin="round"/>` +
                `<rect x="14" y="14" width="${w - 28}" height="${h - 28}" fill="none" stroke="${inkC}" stroke-width="12"/>`;
            return wrap(w, h, body);
        }

        case 'claw': {
            // three tapered claw marks torn across the card, glowing at the edges
            const slash = (x0: number, y0: number, x1: number, y1: number, width: number) => {
                const n = 28;
                const nx = -(y1 - y0);
                const ny = x1 - x0;
                const nl = Math.hypot(nx, ny);
                const left: string[] = [];
                const right: string[] = [];
                for (let i = 0; i <= n; i++) {
                    const t = i / n;
                    const bend = Math.sin(t * Math.PI) * 40;
                    const half = (width / 2) * Math.pow(Math.sin(t * Math.PI), 0.7) * (0.85 + 0.15 * Math.sin(t * 17));
                    const x = x0 + (x1 - x0) * t + (nx / nl) * bend;
                    const y = y0 + (y1 - y0) * t + (ny / nl) * bend;
                    left.push(`${r1(x + (nx / nl) * half)} ${r1(y + (ny / nl) * half)}`);
                    right.unshift(`${r1(x - (nx / nl) * half)} ${r1(y - (ny / nl) * half)}`);
                }
                return `M${left.join('L')}L${right.join('L')}Z`;
            };
            let d = '';
            for (let i = 0; i < 3; i++) {
                const off = i * 120;
                d += slash(w * 1.02 - off * 0.2, h * 0.02 + off, w * 0.2 - off * 0.6, h * 0.62 + off * 0.9, 58 - i * 6);
            }
            let lattice = '';
            const s = 90;
            for (let k = -h; k < w + h; k += s) lattice += `M${k} 0L${k + h} ${h}M${k} ${h}L${k + h} 0`;
            const body =
                `<rect x="${-w * 0.3}" y="${-h * 0.3}" width="${w * 1.3}" height="${w * 1.3}" fill="url(#g)"/>` +
                `<path d="${lattice}" stroke="${ink}" stroke-opacity="0.035" stroke-width="2"/>` +
                `<path d="${d}" fill="${acc}" fill-opacity="0.75" filter="url(#b)"/>` +
                `<path d="${d}" fill="#05030A" fill-opacity="0.92" stroke="${acc}" stroke-opacity="0.9" stroke-width="3"/>` +
                `<rect width="${w}" height="${h}" filter="url(#n)" opacity="0.1"/>`;
            const defs = glowDef('g', acc, 0.22) + `<filter id="b" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="16"/></filter>` + noiseDef('n', 0.9);
            return wrap(w, h, body, defs);
        }

        default:
            return wrap(w, h, '');
    }
}

