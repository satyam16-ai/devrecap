import { z } from 'zod';
import { alpha, luminance, mix } from './color';

// Everything here is plain data, safe to import from client components.

export const CARD_SIZE = {
    card: { width: 1080, height: 1350 }, // 4:5, Instagram/LinkedIn feed
    story: { width: 1080, height: 1920 }, // 9:16, stories
} as const;

export const PREVIEW_WIDTH = 720; // watermarked previews are never larger than this

// Background art drawn behind the card (see lib/cards/patterns.ts)
export type PatternId =
    | 'glow'
    | 'hex'
    | 'circuit'
    | 'waves'
    | 'topo'
    | 'grain'
    | 'stars'
    | 'blueprint'
    | 'pixels'
    | 'neural'
    | 'ronin'
    | 'burst'
    | 'hud'
    | 'web'
    | 'spotlight'
    | 'rain'
    | 'moon'
    | 'lightning'
    | 'speed'
    | 'gamma'
    | 'sigil'
    | 'cosmic'
    | 'halftone'
    | 'claw';

// How themes are grouped in the studio's theme picker, in display order
export const THEME_GROUPS = [
    { id: 'lux', name: 'Luxury' },
    { id: 'tech', name: 'Futuristic' },
    { id: 'hero', name: 'Superheroes' },
    { id: 'play', name: 'Anime & games' },
    { id: 'mood', name: 'Moods' },
    { id: 'minimal', name: 'Minimal' },
] as const;
export type ThemeGroup = (typeof THEME_GROUPS)[number]['id'];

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
    heat: [string, string, string, string]; // heatmap levels 1-4, one hue light to strong
    vs: [string, string]; // battle: player 1, player 2
    pattern: PatternId;
    group: ThemeGroup;
    // Theme flavour for stat labels, e.g. "XP Earned" instead of "Contributions"
    labels?: { total?: string; streak?: string };
}

interface ThemeSeed {
    id: string;
    name: string;
    bg: [string, string];
    text: string;
    accent: string;
    cell: string; // strongest heatmap colour
    vs2: string; // battle opponent colour
    pattern: PatternId;
    group: ThemeGroup;
    muted?: string; // override when the derived label colour is too faint
    labels?: Palette['labels'];
}

// Dark themes from the original DevRecap set. Heat ramps run from the background to `cell`.
function theme(s: ThemeSeed): Palette {
    return {
        id: s.id,
        name: s.name,
        mode: 'dark',
        bg: s.bg,
        text: s.text,
        muted: s.muted ?? mix(s.text, s.bg[0], 0.34),
        tile: alpha(s.text, 0.06),
        line: alpha(s.text, 0.13),
        accent: s.accent,
        onAccent: luminance(s.accent) > 0.4 ? mix(s.bg[0], '#000000', 0.4) : '#FFFFFF',
        heat: [mix(s.bg[0], s.cell, 0.4), mix(s.bg[0], s.cell, 0.6), mix(s.bg[0], s.cell, 0.8), s.cell],
        vs: [s.cell, s.vs2],
        pattern: s.pattern,
        group: s.group,
        labels: s.labels,
    };
}

export const PALETTES: Palette[] = [
    theme({
        id: 'midnight-gold',
        name: 'Midnight Gold',
        group: 'lux',
        bg: ['#17130D', '#07070c'],
        accent: '#F9CA73',
        cell: '#F9CA73',
        text: '#fafafa',
        vs2: '#ff6f89',
        pattern: 'sigil',
    }),
    theme({
        id: 'black-diamond',
        name: 'Black Diamond',
        group: 'lux',
        bg: ['#15161b', '#07070c'],
        accent: '#e1e6ff',
        cell: '#e1e6ff',
        text: '#fafafa',
        vs2: '#ff6f89',
        pattern: 'hex',
    }),
    theme({
        id: 'royal-emerald',
        name: 'Royal Emerald',
        group: 'lux',
        bg: ['#022c26', '#07070c'],
        accent: '#59efba',
        cell: '#59efba',
        text: '#fafafa',
        vs2: '#ff6f89',
        pattern: 'topo',
    }),
    theme({
        id: 'sapphire',
        name: 'Sapphire',
        group: 'lux',
        bg: ['#122058', '#07070c'],
        accent: '#72acff',
        cell: '#72acff',
        text: '#fafafa',
        vs2: '#ff6f89',
        pattern: 'waves',
    }),
    theme({
        id: 'platinum',
        name: 'Platinum',
        group: 'lux',
        bg: ['#30333f', '#07070c'],
        accent: '#d6e1ff',
        cell: '#d6e1ff',
        text: '#fafafa',
        vs2: '#ff6f89',
        pattern: 'hud',
    }),
    theme({
        id: 'crimson-velvet',
        name: 'Crimson Velvet',
        group: 'lux',
        bg: ['#510d25', '#07070c'],
        accent: '#ff9595',
        cell: '#ff9595',
        text: '#fafafa',
        vs2: '#ff6f89',
        pattern: 'grain',
    }),
    theme({
        id: 'rose-gold',
        name: 'Rose Gold',
        group: 'lux',
        bg: ['#492426', '#07070c'],
        accent: '#ffb5a2',
        cell: '#ffb5a2',
        text: '#fafafa',
        vs2: '#ff6f89',
        pattern: 'stars',
    }),
    theme({
        id: 'pure-silver',
        name: 'Pure Silver',
        group: 'lux',
        bg: ['#2a3143', '#07070c'],
        accent: '#effaff',
        cell: '#effaff',
        text: '#fafafa',
        vs2: '#ff6f89',
        pattern: 'hex',
    }),
    theme({
        id: 'electric-pulse',
        name: 'Electric Pulse',
        group: 'tech',
        bg: ['#132249', '#07070c'],
        accent: '#36f9ed',
        cell: '#36f9ed',
        text: '#fafafa',
        vs2: '#ff6f89',
        pattern: 'circuit',
    }),
    theme({
        id: 'quantum',
        name: 'Quantum',
        group: 'tech',
        bg: ['#2c1851', '#07070c'],
        accent: '#aa95ff',
        cell: '#aa95ff',
        text: '#fafafa',
        vs2: '#ff6f89',
        pattern: 'neural',
    }),
    theme({
        id: 'holographic',
        name: 'Holographic',
        group: 'tech',
        bg: ['#153448', '#07070c'],
        accent: '#8efaff',
        cell: '#8efaff',
        text: '#fafafa',
        vs2: '#ff6f89',
        pattern: 'waves',
    }),
    theme({
        id: 'neon-tokyo',
        name: 'Neon Tokyo',
        group: 'tech',
        bg: ['#410e43', '#07070c'],
        accent: '#ff81e6',
        cell: '#ff81e6',
        text: '#fafafa',
        vs2: '#ff6f89',
        pattern: 'rain',
    }),
    theme({
        id: 'matrix-rain',
        name: 'Matrix Rain',
        group: 'tech',
        bg: ['#042d17', '#07070c'],
        accent: '#55ff81',
        cell: '#55ff81',
        text: '#fafafa',
        vs2: '#ff6f89',
        pattern: 'rain',
    }),
    theme({
        id: 'digital-horizon',
        name: 'Digital Horizon',
        group: 'tech',
        bg: ['#0e233a', '#07070c'],
        accent: '#44d9ff',
        cell: '#44d9ff',
        text: '#fafafa',
        vs2: '#ff6f89',
        pattern: 'blueprint',
    }),
    theme({
        id: 'artificial-intelligence',
        name: 'Artificial Intelligence',
        group: 'tech',
        bg: ['#161331', '#07070c'],
        accent: '#f1adff',
        cell: '#f1adff',
        text: '#fafafa',
        vs2: '#ff6f89',
        pattern: 'neural',
    }),
    theme({
        id: 'pixel-quest',
        name: 'Pixel Quest',
        group: 'play',
        bg: ['#13244a', '#07070c'],
        accent: '#6affb5',
        cell: '#6affb5',
        text: '#fafafa',
        vs2: '#ff6f89',
        pattern: 'pixels',
    }),
    theme({
        id: 'retro-arcade',
        name: 'Retro Arcade',
        group: 'play',
        bg: ['#271042', '#07070c'],
        accent: '#ffe864',
        cell: '#ffe864',
        text: '#fafafa',
        vs2: '#ff6f89',
        pattern: 'pixels',
    }),
    theme({
        id: 'dragon-spirit',
        name: 'Dragon Spirit',
        group: 'play',
        bg: ['#45170a', '#07070c'],
        accent: '#ffae4a',
        cell: '#ffae4a',
        text: '#fafafa',
        vs2: '#ff6f89',
        pattern: 'burst',
    }),
    theme({
        id: 'shadow-ninja',
        name: 'Shadow Ninja',
        group: 'play',
        bg: ['#180f2e', '#07070c'],
        accent: '#c1a0ff',
        cell: '#c1a0ff',
        text: '#fafafa',
        vs2: '#ff6f89',
        pattern: 'moon',
    }),
    theme({
        id: 'samurai-dawn',
        name: 'Samurai Dawn',
        group: 'play',
        bg: ['#4e1524', '#07070c'],
        accent: '#ff9073',
        cell: '#ff9073',
        text: '#fafafa',
        vs2: '#ff6f89',
        pattern: 'ronin',
    }),
    theme({
        id: 'final-level',
        name: 'Final Level',
        group: 'play',
        bg: ['#220a4d', '#07070c'],
        accent: '#f58eff',
        cell: '#f58eff',
        text: '#fafafa',
        vs2: '#ff6f89',
        pattern: 'speed',
    }),
    theme({
        id: 'midnight-sky',
        name: 'Midnight Sky',
        group: 'mood',
        bg: ['#160d49', '#07070c'],
        accent: '#aa84ff',
        cell: '#bc9fff',
        text: '#fafafa',
        vs2: '#ff6f89',
        pattern: 'stars',
    }),
    theme({
        id: 'volcano',
        name: 'Volcano',
        group: 'mood',
        bg: ['#430f0d', '#07070c'],
        accent: '#ff784f',
        cell: '#ff784f',
        text: '#fafafa',
        vs2: '#ff6f89',
        pattern: 'gamma',
    }),
    theme({
        id: 'graphite',
        name: 'Graphite',
        group: 'minimal',
        bg: ['#17171a', '#07070c'],
        accent: '#d7d7d7',
        cell: '#d7d7d7',
        text: '#fafafa',
        vs2: '#ff6f89',
        pattern: 'grain',
    }),
    theme({
        id: 'developer-dark',
        name: 'Developer Dark',
        group: 'minimal',
        bg: ['#101711', '#07070c'],
        accent: '#acfe51',
        cell: '#acfe51',
        text: '#fafafa',
        vs2: '#ff6f89',
        pattern: 'circuit',
    }),
    theme({
        id: 'blueprint',
        name: 'Blueprint',
        group: 'minimal',
        bg: ['#0b2548', '#07070c'],
        accent: '#85ceff',
        cell: '#85ceff',
        text: '#fafafa',
        vs2: '#ff6f89',
        pattern: 'blueprint',
    }),
    theme({
        id: 'monochrome',
        name: 'Monochrome',
        group: 'minimal',
        bg: ['#171719', '#07070c'],
        accent: '#ffffff',
        cell: '#ffffff',
        text: '#fafafa',
        vs2: '#ff6f89',
        pattern: 'glow',
    }),
    theme({
        id: 'midnight',
        name: 'Midnight',
        group: 'mood',
        bg: ['#0F172A', '#020617'],
        text: '#E2E8F0',
        accent: '#60A5FA',
        cell: '#3B82F6',
        vs2: '#E76624',
        pattern: 'hex',
    }),
    theme({
        id: 'forest',
        name: 'Forest',
        group: 'mood',
        bg: ['#022C22', '#052E16'],
        text: '#D1FAE5',
        accent: '#34D399',
        cell: '#10B981',
        vs2: '#E24D8B',
        pattern: 'topo',
    }),
    theme({
        id: 'sunset',
        name: 'Sunset',
        group: 'mood',
        bg: ['#431407', '#0F172A'],
        text: '#FFEDD5',
        accent: '#FB923C',
        cell: '#F97316',
        vs2: '#338CED',
        pattern: 'grain',
    }),
    theme({
        id: 'cyberpunk',
        name: 'Cyberpunk',
        group: 'play',
        bg: ['#4A044E', '#3B0764'],
        text: '#FAE8FF',
        accent: '#E879F9',
        cell: '#D946EF',
        vs2: '#00A888',
        pattern: 'circuit',
    }),
    theme({
        id: 'crimson',
        name: 'Crimson',
        group: 'mood',
        bg: ['#450A0A', '#020617'],
        text: '#FEE2E2',
        accent: '#F87171',
        cell: '#EF4444',
        vs2: '#338CED',
        pattern: 'hex',
    }),
    theme({
        id: 'aurora',
        name: 'Aurora',
        group: 'mood',
        bg: ['#042F2E', '#0F172A'],
        text: '#CCFBF1',
        accent: '#2DD4BF',
        cell: '#14B8A6',
        vs2: '#E24D8B',
        pattern: 'waves',
    }),
    theme({
        id: 'golden',
        name: 'Golden Hour',
        group: 'mood',
        bg: ['#422006', '#451A03'],
        text: '#FEF9C3',
        accent: '#FACC15',
        cell: '#EAB308',
        vs2: '#338CED',
        pattern: 'grain',
    }),
    theme({
        id: 'glacier',
        name: 'Glacier',
        group: 'mood',
        bg: ['#083344', '#172554'],
        text: '#CFFAFE',
        accent: '#22D3EE',
        cell: '#06B6D4',
        vs2: '#E76624',
        pattern: 'waves',
    }),
    theme({
        id: 'lavender',
        name: 'Lavender',
        group: 'mood',
        bg: ['#2E1065', '#0F172A'],
        text: '#EDE9FE',
        accent: '#A78BFA',
        cell: '#8B5CF6',
        vs2: '#00A888',
        pattern: 'grain',
    }),
    theme({
        id: 'cotton-candy',
        name: 'Cotton Candy',
        group: 'mood',
        bg: ['#2D1B2E', '#1F1235'],
        text: '#FCE7F3',
        accent: '#F472B6',
        cell: '#EC4899',
        vs2: '#338CED',
        pattern: 'stars',
    }),
    theme({
        id: 'code-rain',
        name: 'Code Rain',
        group: 'play',
        bg: ['#03110A', '#010402'],
        text: '#86EFAC',
        accent: '#4ADE80',
        cell: '#22C55E',
        vs2: '#E24D8B',
        pattern: 'rain',
        labels: { total: 'Packets Sent', streak: 'Uptime' },
    }),
    theme({
        id: 'vampire',
        name: 'Vampire',
        group: 'mood',
        bg: ['#111827', '#450A0A'],
        text: '#F3F4F6',
        accent: '#EF4444',
        cell: '#DC2626',
        vs2: '#338CED',
        pattern: 'moon',
    }),
    theme({
        id: 'dev-hybrid',
        name: 'Dev Hybrid',
        group: 'minimal',
        bg: ['#161B22', '#0D1117'],
        text: '#E2E8F0',
        accent: '#60A5FA',
        cell: '#22C55E',
        vs2: '#338CED',
        pattern: 'hex',
    }),
    theme({
        id: 'noir',
        name: 'Noir',
        group: 'minimal',
        bg: ['#0A0B0D', '#020203'],
        text: '#FAFAFA',
        accent: '#A1A1AA',
        cell: '#F4F4F5',
        vs2: '#E76624',
        pattern: 'grain',
    }),
    theme({
        id: 'deep-ocean',
        name: 'Deep Ocean',
        group: 'mood',
        bg: ['#0F172A', '#020617'],
        text: '#E0F2FE',
        accent: '#38BDF8',
        cell: '#0EA5E9',
        vs2: '#E76624',
        pattern: 'waves',
    }),
    theme({
        id: 'architect',
        name: 'Architect',
        group: 'minimal',
        bg: ['#0F172A', '#0B1222'],
        text: '#DBEAFE',
        accent: '#22D3EE',
        cell: '#06B6D4',
        vs2: '#E76624',
        pattern: 'blueprint',
        labels: { total: 'Revisions', streak: 'Flow State' },
    }),
    theme({
        id: 'arcade',
        name: '8-Bit Arcade',
        group: 'play',
        bg: ['#2E1065', '#1E0845'],
        text: '#F5D0FE',
        accent: '#FACC15',
        cell: '#EAB308',
        vs2: '#E24D8B',
        pattern: 'pixels',
        labels: { total: 'XP Earned', streak: 'Combo Streak' },
    }),
    theme({
        id: 'ai-core',
        name: 'AI Core',
        group: 'play',
        bg: ['#09090B', '#140A0E'],
        text: '#FFE4E6',
        accent: '#F43F5E',
        cell: '#E11D48',
        vs2: '#338CED',
        pattern: 'neural',
        labels: { total: 'Neural Links', streak: 'Uptime' },
    }),
    theme({
        id: 'ronin',
        name: 'Ronin',
        group: 'play',
        bg: ['#1A0505', '#0C0202'],
        text: '#FEE2E2',
        accent: '#EF4444',
        cell: '#DC2626',
        vs2: '#D28E05',
        pattern: 'ronin',
        labels: { total: 'Fatal Strikes', streak: 'Discipline' },
    }),
    theme({
        id: 'shonen',
        name: 'Shonen',
        group: 'play',
        bg: ['#0F172A', '#1A1030'],
        text: '#FCE7F3',
        accent: '#22D3EE',
        cell: '#EC4899',
        vs2: '#1FA3D6',
        pattern: 'burst',
        labels: { total: 'Power Level', streak: 'Training Arc' },
    }),
    theme({
        id: 'iron-tech',
        name: 'Iron Tech',
        group: 'hero',
        bg: ['#2A0A0A', '#1A0606'],
        text: '#FEF9C3',
        accent: '#FACC15',
        cell: '#EAB308',
        vs2: '#338CED',
        pattern: 'hud',
        labels: { total: 'Protocol Updates', streak: 'Power Output' },
    }),
    theme({
        id: 'web-weaver',
        name: 'Web Weaver',
        group: 'hero',
        bg: ['#1E0A0A', '#0E1430'],
        text: '#DBEAFE',
        accent: '#EF4444',
        cell: '#DC2626',
        vs2: '#338CED',
        pattern: 'web',
        labels: { total: 'Webs Spun', streak: 'Swing Streak' },
    }),
    theme({
        id: 'night-watch',
        name: 'Night Watch',
        group: 'hero',
        bg: ['#08090B', '#0F1116'],
        text: '#CBD5E1',
        accent: '#EAB308',
        cell: '#CA8A04',
        vs2: '#338CED',
        pattern: 'spotlight',
        labels: { total: 'Nights Patrolled', streak: 'On Duty' },
    }),
    // Original superhero-style themes. Names and art are our own: no studio characters, logos or emblems.
    theme({
        id: 'thunder',
        name: 'Thunder',
        group: 'hero',
        bg: ['#0B1433', '#03050E'],
        text: '#E0F2FE',
        accent: '#7DD3FC',
        cell: '#38BDF8',
        vs2: '#F59E0B',
        pattern: 'lightning',
        labels: { total: 'Lightning Strikes', streak: 'Storm Streak' },
    }),
    theme({
        id: 'speedster',
        name: 'Speedster',
        group: 'hero',
        bg: ['#3D0808', '#140202'],
        text: '#FEF3C7',
        accent: '#FDE047',
        cell: '#FACC15',
        vs2: '#38BDF8',
        pattern: 'speed',
        labels: { total: 'Sprints Run', streak: 'Velocity' },
    }),
    theme({
        id: 'gamma',
        name: 'Gamma',
        group: 'hero',
        bg: ['#072A12', '#020A05'],
        text: '#ECFCCB',
        accent: '#A3E635',
        cell: '#84CC16',
        vs2: '#A855F7',
        pattern: 'gamma',
        labels: { total: 'Power Surges', streak: 'Rage Streak' },
    }),
    theme({
        id: 'sorcerer',
        name: 'Sorcerer',
        group: 'hero',
        bg: ['#140C33', '#05040E'],
        text: '#FFEDD5',
        accent: '#FB923C',
        cell: '#F97316',
        vs2: '#22D3EE',
        pattern: 'sigil',
        labels: { total: 'Spells Cast', streak: 'Ritual Streak' },
    }),
    theme({
        id: 'cosmic',
        name: 'Cosmic',
        group: 'hero',
        bg: ['#1C0B3D', '#05030E'],
        text: '#F5F3FF',
        accent: '#FBBF24',
        cell: '#C084FC',
        vs2: '#22D3EE',
        pattern: 'cosmic',
        labels: { total: 'Stars Forged', streak: 'Orbit Streak' },
    }),
    theme({
        id: 'comic-pop',
        name: 'Comic Pop',
        group: 'hero',
        bg: ['#C81E1E', '#6B0F0F'],
        text: '#FFFBEB',
        muted: '#FED7D7',
        accent: '#FDE047',
        cell: '#FACC15',
        vs2: '#38BDF8',
        pattern: 'halftone',
        labels: { total: 'Power Hits', streak: 'Hero Streak' },
    }),
    theme({
        id: 'night-claw',
        name: 'Night Claw',
        group: 'hero',
        bg: ['#150D29', '#05030A'],
        text: '#EDE9FE',
        accent: '#A78BFA',
        cell: '#8B5CF6',
        vs2: '#F59E0B',
        pattern: 'claw',
        labels: { total: 'Strikes Landed', streak: 'Hunt Streak' },
    }),
    {
        id: 'volt',
        name: 'Volt',
        mode: 'dark',
        bg: ['#0B0B0C', '#141416'],
        text: '#F4F4EF',
        muted: '#A1A1A8',
        tile: 'rgba(255,255,255,0.045)',
        line: 'rgba(255,255,255,0.10)',
        accent: '#D4FF3A',
        onAccent: '#10130A',
        heat: ['#6A801D', '#8CA826', '#B0D430', '#D4FF3A'],
        vs: ['#7FA600', '#8A7CFF'],
        pattern: 'glow',
        group: 'minimal',
    },
    {
        id: 'daylight',
        name: 'Daylight',
        mode: 'light',
        bg: ['#F3F4F6', '#E7E9EE'],
        text: '#0E1116',
        muted: '#535A66',
        tile: 'rgba(14,17,22,0.045)',
        line: 'rgba(14,17,22,0.11)',
        accent: '#2F45FF',
        onAccent: '#FFFFFF',
        heat: ['#8D99FF', '#4E61FF', '#2739D1', '#1B2894'],
        vs: ['#2F45FF', '#E2551F'],
        pattern: 'glow',
        group: 'minimal',
    },
];

PALETTES.push(
    { ...PALETTES.find((p) => p.id === 'daylight')!, id: 'snow', name: 'Snow', bg: ['#fafafa', '#eeeef0'] },
    { ...PALETTES.find((p) => p.id === 'noir')!, id: 'carbon-weave', name: 'Carbon', pattern: 'hex' },
);

// Palette ids from the first v3 build, still accepted in links and saved purchases
export const PALETTE_ALIASES: Record<string, string> = {
    carbon: 'noir',
    ember: 'sunset',
    orchid: 'lavender',
    moss: 'forest',
    dusk: 'cotton-candy',
    cobalt: 'deep-ocean',
};

export const resolvePaletteId = (id: string | undefined) => (id ? (PALETTE_ALIASES[id] ?? id) : id);

export interface FontOption {
    id: string;
    name: string;
    display: string; // family for names and big numbers
    body: string; // family for labels
}

export const FONTS: FontOption[] = [
    { id: 'geist', name: 'Standard', display: 'Geist', body: 'Geist' },
    { id: 'outfit', name: 'Outfit', display: 'Outfit', body: 'Outfit' },
    { id: 'space', name: 'Space Grotesk', display: 'Space Grotesk', body: 'Space Grotesk' },
    { id: 'fira', name: 'Fira Code', display: 'Fira Code', body: 'Fira Code' },
    { id: 'pixel', name: 'Pixel Arcade', display: 'Press Start 2P', body: 'Geist Mono' },
    { id: 'playfair', name: 'Classic Serif', display: 'Playfair Display', body: 'Geist' },
    { id: 'jetbrains', name: 'JetBrains Mono', display: 'JetBrains Mono', body: 'JetBrains Mono' },
    { id: 'bricolage', name: 'Bricolage', display: 'Bricolage Grotesque', body: 'Bricolage Grotesque' },
    { id: 'anton', name: 'Anton', display: 'Anton', body: 'Geist' },
    { id: 'comic', name: 'Comic', display: 'Bangers', body: 'Geist' },
    { id: 'geist-mono', name: 'Geist Mono', display: 'Geist Mono', body: 'Geist Mono' },
];

export interface TemplateOption {
    id: string;
    name: string;
    blurb: string;
    kind: 'recap' | 'battle';
    defaultFont: string;
    preset?: string;
}

export const TEMPLATES: TemplateOption[] = [
    {
        id: 'signature',
        name: 'Signature',
        blurb: 'Developer identity',
        kind: 'recap',
        defaultFont: 'space',
        preset: 'developer-dark',
    },
    {
        id: 'obsidian',
        name: 'Obsidian',
        blurb: 'Gilded membership',
        kind: 'recap',
        defaultFont: 'playfair',
        preset: 'midnight-gold',
    },
    { id: 'hologram', name: 'Holographic', blurb: 'Prismatic foil', kind: 'recap', defaultFont: 'outfit', preset: 'holographic' },
    {
        id: 'circuit',
        name: 'Neon Circuit',
        blurb: 'Activity monitor',
        kind: 'recap',
        defaultFont: 'jetbrains',
        preset: 'electric-pulse',
    },
    { id: 'cli', name: 'Terminal Pro', blurb: 'Command history', kind: 'recap', defaultFont: 'fira', preset: 'matrix-rain' },
    { id: 'minimal', name: 'Minimal', blurb: 'Editorial study', kind: 'recap', defaultFont: 'geist', preset: 'snow' },
    {
        id: 'tiles',
        name: 'Bento Pro',
        blurb: 'A year in tiles',
        kind: 'recap',
        defaultFont: 'bricolage',
        preset: 'royal-emerald',
    },
    { id: 'arcade', name: 'Arcade', blurb: 'The XP report', kind: 'recap', defaultFont: 'pixel', preset: 'retro-arcade' },
    { id: 'manga', name: 'Manga', blurb: 'Ink and halftone', kind: 'recap', defaultFont: 'comic', preset: 'comic-pop' },
    { id: 'orbit', name: 'Cosmic', blurb: 'Orbital panorama', kind: 'recap', defaultFont: 'space', preset: 'midnight-sky' },
    { id: 'champion', name: 'Champion', blurb: 'The trophy case', kind: 'recap', defaultFont: 'anton', preset: 'volcano' },
    {
        id: 'wrapped',
        name: 'Developer Wrapped',
        blurb: 'Big type and colour',
        kind: 'recap',
        defaultFont: 'bricolage',
        preset: 'volt',
    },
    { id: 'duel', name: 'Duel', blurb: 'Split screen', kind: 'battle', defaultFont: 'anton', preset: 'neon-tokyo' },
    { id: 'arena', name: 'Arena', blurb: 'Championship podium', kind: 'battle', defaultFont: 'space', preset: 'midnight-gold' },
    { id: 'classic', name: 'Classic', blurb: 'Profile, rank and badges', kind: 'recap', defaultFont: 'geist' },
    { id: 'pulse', name: 'Pulse', blurb: 'Big number, full-year heatmap', kind: 'recap', defaultFont: 'geist' },
    { id: 'bento', name: 'Bento', blurb: 'Your year in tiles', kind: 'recap', defaultFont: 'bricolage' },
    { id: 'terminal', name: 'Terminal', blurb: 'Straight from the CLI', kind: 'recap', defaultFont: 'geist-mono' },
    { id: 'poster', name: 'Poster', blurb: 'Editorial, type first', kind: 'recap', defaultFont: 'anton' },
    { id: 'versus', name: 'Versus', blurb: 'Two devs, one card', kind: 'battle', defaultFont: 'geist' },
];

// Background art, picked separately from the colours. Without a choice a card uses its theme's own art.
export const TEXTURES: { id: PatternId; name: string }[] = [
    { id: 'glow', name: 'Plain glow' },
    { id: 'lightning', name: 'Lightning' },
    { id: 'web', name: 'Web' },
    { id: 'hud', name: 'HUD rings' },
    { id: 'speed', name: 'Speed lines' },
    { id: 'gamma', name: 'Shockwave' },
    { id: 'sigil', name: 'Sigil' },
    { id: 'cosmic', name: 'Cosmos' },
    { id: 'halftone', name: 'Comic burst' },
    { id: 'claw', name: 'Claw marks' },
    { id: 'spotlight', name: 'Spotlight' },
    { id: 'moon', name: 'Moon' },
    { id: 'ronin', name: 'Rising sun' },
    { id: 'burst', name: 'Burst' },
    { id: 'rain', name: 'Rain' },
    { id: 'stars', name: 'Stars' },
    { id: 'circuit', name: 'Circuit' },
    { id: 'neural', name: 'Neural' },
    { id: 'pixels', name: 'Pixels' },
    { id: 'hex', name: 'Hexagons' },
    { id: 'blueprint', name: 'Blueprint' },
    { id: 'topo', name: 'Contours' },
    { id: 'waves', name: 'Waves' },
    { id: 'grain', name: 'Grain' },
];

export const ACTIVITY_STYLES = ['heatmap', 'line', 'bar', 'monthly'] as const;
export type ActivityStyle = (typeof ACTIVITY_STYLES)[number];

const ids = <T extends { id: string }>(list: T[]) => list.map((x) => x.id) as [string, ...string[]];

// Strip control characters and collapse whitespace in user text
const cleanText = (s: string) =>
    s
        .replace(/[\u0000-\u001F\u007F]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();

export const cardConfigSchema = z
    .object({
        kind: z.enum(['recap', 'battle']),
        platform: z.enum(['github', 'leetcode']),
        usernames: z.array(z.string().trim().min(1).max(40)).min(1).max(2),
        year: z.number().int().min(2008).max(2100),
        template: z.enum(ids(TEMPLATES)),
        palette: z.preprocess((v) => (typeof v === 'string' ? resolvePaletteId(v) : v), z.enum(ids(PALETTES))),
        font: z.enum(ids(FONTS)),
        format: z.enum(['card', 'story']),
        show: z.object({
            avatar: z.boolean(),
            bio: z.boolean().default(true),
            heatmap: z.boolean(),
            stats: z.boolean(),
            breakdown: z.boolean(),
            badges: z.boolean(),
            qr: z.boolean(),
        }),
        // Gold ring, verified tick and gold badges (the old "Premium mode" look)
        elite: z.boolean().default(false),
        activity: z.enum(ACTIVITY_STYLES).default('heatmap'),
        qrTarget: z.enum(['profile', 'devrecap']),
        accent: z
            .string()
            .regex(/^#[0-9a-fA-F]{6}$/)
            .optional(),
        intensity: z.number().int().min(0).max(100).optional(),
        texture: z.enum(ids(TEXTURES)).optional(),
        border: z.enum(['plain', 'double', 'corners']).optional(),
        about: z.string().max(80).transform(cleanText).optional(),
        metric: z
            .enum(['auto', 'commits', 'pullRequests', 'reviews', 'stars', 'solved', 'hard', 'current', 'month', 'consistency'])
            .optional(),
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

export const DEFAULT_PALETTE = 'midnight';

export function defaultConfig(partial: Partial<CardConfig> & Pick<CardConfig, 'usernames' | 'platform' | 'year'>): CardConfig {
    // ignore keys that are present but undefined, so they don't wipe the defaults
    const given = Object.fromEntries(Object.entries(partial).filter(([, v]) => v !== undefined)) as typeof partial;
    const kind = given.kind ?? (given.usernames.length === 2 ? 'battle' : 'recap');
    const template = given.template ?? (kind === 'battle' ? 'versus' : 'classic');
    if (given.palette) given.palette = resolvePaletteId(given.palette);
    return {
        kind,
        template,
        palette: DEFAULT_PALETTE,
        font: TEMPLATES.find((t) => t.id === template)?.defaultFont ?? 'geist',
        format: 'card',
        show: { avatar: true, bio: true, heatmap: true, stats: true, breakdown: true, badges: true, qr: true },
        elite: template === 'classic',
        activity: 'heatmap',
        qrTarget: 'profile',
        quote: '',
        uploadId: null,
        ...given,
    };
}

export const paletteById = (id: string) =>
    PALETTES.find((p) => p.id === resolvePaletteId(id)) ?? PALETTES.find((p) => p.id === DEFAULT_PALETTE)!;
export const fontById = (id: string) => FONTS.find((f) => f.id === id) ?? FONTS[0];
export const collection = TEMPLATES.filter((t) => t.preset);
export const editions = collection.filter((t) => t.kind === 'recap');
export function presetConfig(t: TemplateOption) {
    return {
        template: t.id,
        palette: t.preset ?? DEFAULT_PALETTE,
        font: t.defaultFont,
        elite: t.id === 'obsidian' || t.id === 'classic',
        accent: undefined,
    };
}
export function designQuery(t: TemplateOption) {
    return '&t=' + t.id + '&c=' + (t.preset || DEFAULT_PALETTE) + '&f=' + t.defaultFont;
}
