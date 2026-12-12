// Small colour helpers for card rendering (hex in, hex/rgba out)

function parse(hex: string): [number, number, number] {
    const h = hex.replace('#', '');
    const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h.slice(0, 6);
    const n = parseInt(full, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

const toHex = (r: number, g: number, b: number) =>
    '#' + [r, g, b].map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('').toUpperCase();

// Linear mix in sRGB: t=0 gives a, t=1 gives b
export function mix(a: string, b: string, t: number): string {
    const [r1, g1, b1] = parse(a);
    const [r2, g2, b2] = parse(b);
    return toHex(r1 + (r2 - r1) * t, g1 + (g2 - g1) * t, b1 + (b2 - b1) * t);
}

// Relative luminance (WCAG), 0..1
export function luminance(hex: string): number {
    const lin = (v: number) => {
        const c = v / 255;
        return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    };
    const [r, g, b] = parse(hex);
    return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

export function alpha(hex: string, a: number): string {
    const [r, g, b] = parse(hex);
    return `rgba(${r},${g},${b},${a})`;
}
