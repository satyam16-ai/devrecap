// URL builders for watermarked sample renders (client-safe)
export interface SampleCard {
    users: string[];
    platform?: 'github' | 'leetcode';
    template?: string;
    palette?: string;
    font?: string;
    year?: number;
    format?: 'card' | 'story';
}

export function sampleCardUrl(s: SampleCard): string {
    const q = new URLSearchParams({ u: s.users.join(','), p: s.platform ?? 'github' });
    if (s.template) q.set('t', s.template);
    if (s.palette) q.set('c', s.palette);
    if (s.font) q.set('f', s.font);
    if (s.year) q.set('y', String(s.year));
    if (s.format && s.format !== 'card') q.set('fmt', s.format);
    return `/api/cards/og?${q.toString()}`;
}

// Clean a username the person typed or pasted: "@name", profile URLs, stray spaces
export function normalizeUsername(raw: string, platform: 'github' | 'leetcode'): string {
    let v = raw.trim();
    const m =
        platform === 'github'
            ? v.match(/github\.com\/([^/?#\s]+)/i)
            : v.match(/leetcode\.com\/(?:u\/)?([^/?#\s]+)/i);
    if (m) v = m[1];
    return v.replace(/^@/, '').trim();
}
