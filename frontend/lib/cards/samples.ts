// Fixed showcase cards for the marketing pages (client-safe data).
// These are rendered WITHOUT a watermark, so they must stay a closed list:
// the sample route only renders ids from here, never a config from the request.
// Every sample uses the original card designs: Classic for a recap, Versus for a battle.

export interface SampleSpec {
    users: string[];
    platform: 'github' | 'leetcode';
    template: 'classic' | 'versus';
    palette: string;
    font: string;
    format?: 'card' | 'story';
}

const recap = (user: string, palette: string, font = 'geist'): SampleSpec => ({
    users: [user],
    platform: 'github',
    template: 'classic',
    palette,
    font,
});

export const SAMPLES = {
    // One Classic card per showcased theme (hero fan, theme gallery, year replay)
    'theme-iron-tech': recap('mitchellh', 'iron-tech'),
    'theme-web-weaver': recap('sindresorhus', 'web-weaver'),
    'theme-thunder': recap('torvalds', 'thunder'),
    'theme-sorcerer': recap('kentcdodds', 'sorcerer'),
    'theme-cosmic': recap('shadcn', 'cosmic', 'outfit'),
    'theme-comic-pop': recap('antfu', 'comic-pop', 'comic'),
    'theme-night-claw': recap('yyx990803', 'night-claw'),

    'theme-midnight-gold': recap('fabpot', 'midnight-gold'),
    'theme-black-diamond': recap('taylorotwell', 'black-diamond'),
    'theme-royal-emerald': recap('posva', 'royal-emerald'),
    'theme-rose-gold': recap('Rich-Harris', 'rose-gold'),

    'theme-electric-pulse': recap('pi0', 'electric-pulse'),
    'theme-holographic': recap('shuding', 'holographic', 'outfit'),
    'theme-neon-tokyo': recap('developit', 'neon-tokyo'),
    'theme-matrix-rain': recap('ThePrimeagen', 'matrix-rain', 'geist-mono'),

    'theme-ronin': recap('torvalds', 'ronin'),
    'theme-shonen': recap('Rich-Harris', 'shonen'),
    'theme-cyberpunk': recap('antfu', 'cyberpunk', 'outfit'),
    'theme-arcade': recap('sindresorhus', 'arcade'),

    'theme-aurora': recap('pi0', 'aurora'),
    'theme-sunset': recap('leerob', 'sunset'),
    'theme-deep-ocean': recap('kentcdodds', 'deep-ocean'),
    'theme-vampire': recap('yyx990803', 'vampire'),

    'theme-architect': recap('leerob', 'architect', 'space'),
    'theme-noir': recap('torvalds', 'noir'),
    'theme-blueprint': recap('fabpot', 'blueprint'),
    'theme-graphite': recap('mitchellh', 'graphite'),

    // Hall of Fame
    'legend-torvalds': recap('torvalds', 'ronin'),
    'legend-gaearon': recap('gaearon', 'iron-tech'),
    'legend-shadcn': recap('shadcn', 'cyberpunk', 'outfit'),
    'legend-leerob': recap('leerob', 'architect', 'space'),

    // Battle
    'battle-landing': { users: ['shadcn', 'leerob'], platform: 'github', template: 'versus', palette: 'speedster', font: 'geist' },
    'battle-page': { users: ['antfu', 'sindresorhus'], platform: 'github', template: 'versus', palette: 'shonen', font: 'geist' },
} satisfies Record<string, SampleSpec>;

export type SampleId = keyof typeof SAMPLES;

export const isSampleId = (id: string): id is SampleId => Object.prototype.hasOwnProperty.call(SAMPLES, id);

// The theme sample for a palette, when one exists
export const themeSample = (palette: string): SampleId | null => {
    const id = `theme-${palette}`;
    return isSampleId(id) ? id : null;
};

// Allowed output widths, so the CDN only ever caches a handful of variants
export const SAMPLE_WIDTHS = [480, 720, 960] as const;

// `year` only busts caches on 1 January; the server always renders the current year
export function sampleUrl(id: SampleId, year: number, width: (typeof SAMPLE_WIDTHS)[number] = 720): string {
    return `/api/cards/sample/${id}?y=${year}&w=${width}`;
}

export function sampleSrcSet(id: SampleId, year: number): string {
    return SAMPLE_WIDTHS.map((w) => `${sampleUrl(id, year, w)} ${w}w`).join(', ');
}
