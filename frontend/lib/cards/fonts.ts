import 'server-only';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import type { FontOption } from './catalog';

type Weight = 400 | 500 | 600 | 700 | 800 | 900;
interface FontFile {
    name: string;
    file: string;
    weight: Weight;
}

// OFL fonts bundled in assets/fonts (see FONTS-LICENSE.txt)
const FILES: Record<string, FontFile[]> = {
    Geist: [
        { name: 'Geist', file: 'geist-400.ttf', weight: 400 },
        { name: 'Geist', file: 'geist-500.ttf', weight: 500 },
        { name: 'Geist', file: 'geist-600.ttf', weight: 600 },
        { name: 'Geist', file: 'geist-700.ttf', weight: 700 },
        { name: 'Geist', file: 'geist-800.ttf', weight: 800 },
    ],
    'Geist Mono': [
        { name: 'Geist Mono', file: 'geist-mono-400.ttf', weight: 400 },
        { name: 'Geist Mono', file: 'geist-mono-500.ttf', weight: 500 },
        { name: 'Geist Mono', file: 'geist-mono-700.ttf', weight: 700 },
    ],
    'Bricolage Grotesque': [
        { name: 'Bricolage Grotesque', file: 'bricolage-400.ttf', weight: 400 },
        { name: 'Bricolage Grotesque', file: 'bricolage-600.ttf', weight: 600 },
        { name: 'Bricolage Grotesque', file: 'bricolage-800.ttf', weight: 800 },
    ],
    'Playfair Display': [
        { name: 'Playfair Display', file: 'playfair-400.ttf', weight: 400 },
        { name: 'Playfair Display', file: 'playfair-700.ttf', weight: 700 },
        { name: 'Playfair Display', file: 'playfair-900.ttf', weight: 900 },
    ],
    Anton: [{ name: 'Anton', file: 'anton-400.ttf', weight: 400 }],
    'Press Start 2P': [{ name: 'Press Start 2P', file: 'pixel-400.ttf', weight: 400 }],
    Outfit: [
        { name: 'Outfit', file: 'outfit-400.ttf', weight: 400 },
        { name: 'Outfit', file: 'outfit-700.ttf', weight: 700 },
        { name: 'Outfit', file: 'outfit-800.ttf', weight: 800 },
    ],
    'Space Grotesk': [
        { name: 'Space Grotesk', file: 'space-400.ttf', weight: 400 },
        { name: 'Space Grotesk', file: 'space-700.ttf', weight: 700 },
    ],
    'Fira Code': [
        { name: 'Fira Code', file: 'fira-400.ttf', weight: 400 },
        { name: 'Fira Code', file: 'fira-700.ttf', weight: 700 },
    ],
    Bangers: [{ name: 'Bangers', file: 'bangers-400.ttf', weight: 400 }],
    'JetBrains Mono': [
        { name: 'JetBrains Mono', file: 'jetbrains-400.ttf', weight: 400 },
        { name: 'JetBrains Mono', file: 'jetbrains-700.ttf', weight: 700 },
        { name: 'JetBrains Mono', file: 'jetbrains-800.ttf', weight: 800 },
    ],
};

const FONT_DIR = path.join(process.cwd(), 'assets', 'fonts');
const cache = new Map<string, Promise<ArrayBuffer>>();

function load(file: string): Promise<ArrayBuffer> {
    let p = cache.get(file);
    if (!p) {
        p = readFile(path.join(FONT_DIR, file)).then((b) => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer);
        p.catch(() => cache.delete(file));
        cache.set(file, p);
    }
    return p;
}

// Fonts for one render: Geist and Geist Mono always, plus the chosen display/body families
export async function fontsFor(font: FontOption) {
    const families = new Set(['Geist', 'Geist Mono', font.display, font.body]);
    const files = [...families].flatMap((f) => FILES[f] ?? []);
    return Promise.all(
        files.map(async (f) => ({ name: f.name, data: await load(f.file), weight: f.weight, style: 'normal' as const })),
    );
}

// Approximate advance width of one digit, in em, used to auto-fit big numbers
export const DIGIT_EM: Record<string, number> = {
    Geist: 0.62,
    'Geist Mono': 0.6,
    'Bricolage Grotesque': 0.6,
    'Playfair Display': 0.6,
    Anton: 0.46,
    'Press Start 2P': 1.0,
    Outfit: 0.58,
    'Space Grotesk': 0.62,
    'Fira Code': 0.6,
    'JetBrains Mono': 0.6,
    Bangers: 0.5,
};

// Rough width of a line of mixed text, in px, for fitting names
export function textWidth(text: string, family: string, size: number): number {
    const em = DIGIT_EM[family] ?? 0.62;
    const mono = /Mono|Code|Press Start/.test(family);
    let width = 0;
    for (const ch of text) width += mono ? em : /[mwMW@]/.test(ch) ? em * 1.45 : /[A-Z0-9]/.test(ch) ? em * 1.08 : /[ilj.,'!|]/.test(ch) ? em * 0.42 : ch === ' ' ? em * 0.45 : em * 0.9;
    return width * size;
}

// Largest size (up to `max`) at which `text` fits `maxWidth`
export function fitText(text: string, family: string, maxWidth: number, max: number, min = 12): number {
    const w = textWidth(text, family, 1);
    return Math.max(min, Math.floor(Math.min(max, maxWidth / Math.max(w, 0.1))));
}

// Font size that fits `text` into `maxWidth`, capped at `max`
export function fitSize(text: string, family: string, maxWidth: number, max: number): number {
    const em = DIGIT_EM[family] ?? 0.62;
    let width = 0;
    for (const ch of text) width += /[0-9A-Za-z#]/.test(ch) ? em : em * 0.5;
    return Math.floor(Math.min(max, maxWidth / Math.max(width, 0.1)));
}
