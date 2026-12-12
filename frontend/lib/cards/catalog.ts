import { z } from 'zod';

// Everything here is plain data, safe to import from client components.

export const CARD_SIZE = {
    card: { width: 1080, height: 1350 }, // 4:5, Instagram/LinkedIn feed
    story: { width: 1080, height: 1920 }, // 9:16, stories
} as const;

export const PREVIEW_WIDTH = 720; // watermarked previews are never larger than this

export interface Palette {
    id: string;
    name: string;
    mode: 'dark' | 'light';
    bg: [string, string];
    text: string;
    muted: string;
    tile: string;
    line: string;
    accent: string; // highlight marks, chips
    onAccent: string; // text on an accent background
    heat: [string, string, string, string]; // heatmap levels 1-4, validated sequential ramps
    vs: [string, string]; // battle: player 1, player 2 (validated categorical pair)
}

// Ramps and battle pairs were checked with the dataviz palette validator
// (single hue, monotone lightness, 2:1 light-end contrast; CVD-separated pairs).
export const PALETTES: Palette[] = [
    {
        id: 'volt', name: 'Volt', mode: 'dark', bg: ['#0B0B0C', '#141416'],
        text: '#F4F4EF', muted: '#A1A1A8', tile: 'rgba(255,255,255,0.045)', line: 'rgba(255,255,255,0.10)',
        accent: '#D4FF3A', onAccent: '#10130A',
        heat: ['#6A801D', '#8CA826', '#B0D430', '#D4FF3A'], vs: ['#7FA600', '#8A7CFF'],
    },
    {
        id: 'carbon', name: 'Carbon', mode: 'dark', bg: ['#0F1014', '#1A1C22'],
        text: '#F2F4F8', muted: '#9EA4B0', tile: 'rgba(255,255,255,0.05)', line: 'rgba(255,255,255,0.11)',
        accent: '#DCE6F7', onAccent: '#0F1014',
        heat: ['#656973', '#8C939F', '#B4BCCB', '#DCE6F7'], vs: ['#4C8DFF', '#F0703A'],
    },
    {
        id: 'daylight', name: 'Daylight', mode: 'light', bg: ['#F3F4F6', '#E7E9EE'],
        text: '#0E1116', muted: '#535A66', tile: 'rgba(14,17,22,0.045)', line: 'rgba(14,17,22,0.11)',
        accent: '#2F45FF', onAccent: '#FFFFFF',
        heat: ['#8D99FF', '#4E61FF', '#2739D1', '#1B2894'], vs: ['#2F45FF', '#E2551F'],
    },
    {
        id: 'ember', name: 'Ember', mode: 'dark', bg: ['#1A0C07', '#2B1209'],
        text: '#FFF1E8', muted: '#C9A595', tile: 'rgba(255,241,232,0.05)', line: 'rgba(255,241,232,0.11)',
        accent: '#FF7A2F', onAccent: '#1A0C07',
        heat: ['#803D18', '#A8511F', '#D46527', '#FF7A2F'], vs: ['#F06A1E', '#1FA89B'],
    },
    {
        id: 'glacier', name: 'Glacier', mode: 'dark', bg: ['#06121C', '#0B2233'],
        text: '#EAF6FF', muted: '#8FB3C9', tile: 'rgba(234,246,255,0.05)', line: 'rgba(234,246,255,0.11)',
        accent: '#5CE1FF', onAccent: '#06121C',
        heat: ['#2E7180', '#3D95A8', '#4CBBD4', '#5CE1FF'], vs: ['#1FA3D6', '#D4851E'],
    },
    {
        id: 'orchid', name: 'Orchid', mode: 'dark', bg: ['#160A1E', '#26102F'],
        text: '#F9EEFF', muted: '#BB9CC8', tile: 'rgba(249,238,255,0.05)', line: 'rgba(249,238,255,0.11)',
        accent: '#E28CFF', onAccent: '#160A1E',
        heat: ['#714680', '#955CA8', '#BC74D4', '#E28CFF'], vs: ['#B65AD9', '#1FAF80'],
    },
    {
        id: 'moss', name: 'Moss', mode: 'dark', bg: ['#0B140E', '#122017'],
        text: '#EAF5EC', muted: '#97B09D', tile: 'rgba(234,245,236,0.05)', line: 'rgba(234,245,236,0.11)',
        accent: '#6FDC8C', onAccent: '#0B140E',
        heat: ['#386E46', '#49915C', '#5CB774', '#6FDC8C'], vs: ['#2FA35A', '#9C7CF0'],
    },
    {
        id: 'dusk', name: 'Dusk', mode: 'dark', bg: ['#1B1030', '#3A1A3F'],
        text: '#FFF0E6', muted: '#D2B1BB', tile: 'rgba(255,240,230,0.06)', line: 'rgba(255,240,230,0.12)',
        accent: '#FFB86B', onAccent: '#1B1030',
        heat: ['#805C36', '#A87947', '#D49959', '#FFB86B'], vs: ['#D27A22', '#5C86E6'],
    },
    {
        id: 'aurora', name: 'Aurora', mode: 'dark', bg: ['#031417', '#08282A'],
        text: '#E6FFF7', muted: '#88B8AC', tile: 'rgba(230,255,247,0.05)', line: 'rgba(230,255,247,0.11)',
        accent: '#3DF5B0', onAccent: '#031417',
        heat: ['#1F7B58', '#28A274', '#33CB92', '#3DF5B0'], vs: ['#14B887', '#9A6BF0'],
    },
    {
        id: 'cobalt', name: 'Cobalt', mode: 'dark', bg: ['#1630FF', '#0B1CB3'],
        text: '#F5F7FF', muted: '#C4CCFF', tile: 'rgba(255,255,255,0.09)', line: 'rgba(255,255,255,0.20)',
        accent: '#D4FF3A', onAccent: '#0B1CB3',
        heat: ['#6977E8', '#96A0F0', '#C2C8F7', '#EEF1FF'], vs: ['#7FA600', '#E0609A'],
    },
];

export interface FontOption {
    id: string;
    name: string;
    display: string; // family for names and big numbers
    body: string; // family for labels
}

export const FONTS: FontOption[] = [
    { id: 'geist', name: 'Geist', display: 'Geist', body: 'Geist' },
    { id: 'geist-mono', name: 'Geist Mono', display: 'Geist Mono', body: 'Geist Mono' },
    { id: 'bricolage', name: 'Bricolage', display: 'Bricolage Grotesque', body: 'Bricolage Grotesque' },
    { id: 'playfair', name: 'Playfair', display: 'Playfair Display', body: 'Geist' },
    { id: 'anton', name: 'Anton', display: 'Anton', body: 'Geist' },
    { id: 'pixel', name: 'Pixel', display: 'Press Start 2P', body: 'Geist Mono' },
];

export interface TemplateOption {
    id: string;
    name: string;
    blurb: string;
    kind: 'recap' | 'battle';
    defaultFont: string;
}

export const TEMPLATES: TemplateOption[] = [
    { id: 'pulse', name: 'Pulse', blurb: 'Big number, full-year heatmap', kind: 'recap', defaultFont: 'geist' },
    { id: 'bento', name: 'Bento', blurb: 'Your year in tiles', kind: 'recap', defaultFont: 'bricolage' },
    { id: 'terminal', name: 'Terminal', blurb: 'Straight from the CLI', kind: 'recap', defaultFont: 'geist-mono' },
    { id: 'poster', name: 'Poster', blurb: 'Editorial, type first', kind: 'recap', defaultFont: 'anton' },
    { id: 'versus', name: 'Versus', blurb: 'Two devs, one card', kind: 'battle', defaultFont: 'geist' },
];

const ids = <T extends { id: string }>(list: T[]) => list.map((x) => x.id) as [string, ...string[]];

// Strip control characters and collapse whitespace in user text
const cleanText = (s: string) => s.replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/\s+/g, ' ').trim();

export const cardConfigSchema = z
    .object({
        kind: z.enum(['recap', 'battle']),
        platform: z.enum(['github', 'leetcode']),
        usernames: z.array(z.string().trim().min(1).max(40)).min(1).max(2),
        year: z.number().int().min(2008).max(2100),
        template: z.enum(ids(TEMPLATES)),
        palette: z.enum(ids(PALETTES)),
        font: z.enum(ids(FONTS)),
        format: z.enum(['card', 'story']),
        show: z.object({
            avatar: z.boolean(),
            heatmap: z.boolean(),
            stats: z.boolean(),
            breakdown: z.boolean(),
            badges: z.boolean(),
            qr: z.boolean(),
        }),
        qrTarget: z.enum(['profile', 'devrecap']),
        quote: z.string().max(100).transform(cleanText),
        uploadId: z.string().uuid().nullable(),
    })
    .superRefine((c, ctx) => {
        const template = TEMPLATES.find((t) => t.id === c.template)!;
        if (template.kind !== c.kind) {
            ctx.addIssue({ code: 'custom', path: ['template'], message: 'Template does not match card kind' });
        }
        if (c.kind === 'battle' && c.usernames.length !== 2) {
            ctx.addIssue({ code: 'custom', path: ['usernames'], message: 'A battle needs two usernames' });
        }
        if (c.kind === 'recap' && c.usernames.length !== 1) {
            ctx.addIssue({ code: 'custom', path: ['usernames'], message: 'A recap needs one username' });
        }
    });

export type CardConfig = z.output<typeof cardConfigSchema>;

export function defaultConfig(partial: Partial<CardConfig> & Pick<CardConfig, 'usernames' | 'platform' | 'year'>): CardConfig {
    // ignore keys that are present but undefined, so they don't wipe the defaults
    const given = Object.fromEntries(Object.entries(partial).filter(([, v]) => v !== undefined)) as typeof partial;
    const kind = given.kind ?? (given.usernames.length === 2 ? 'battle' : 'recap');
    const template = given.template ?? (kind === 'battle' ? 'versus' : 'pulse');
    return {
        kind,
        template,
        palette: 'volt',
        font: TEMPLATES.find((t) => t.id === template)?.defaultFont ?? 'geist',
        format: 'card',
        show: { avatar: true, heatmap: true, stats: true, breakdown: true, badges: true, qr: true },
        qrTarget: 'profile',
        quote: '',
        uploadId: null,
        ...given,
    };
}

export const paletteById = (id: string) => PALETTES.find((p) => p.id === id) ?? PALETTES[0];
export const fontById = (id: string) => FONTS.find((f) => f.id === id) ?? FONTS[0];
