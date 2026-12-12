import { describe, expect, it } from 'vitest';
import { PALETTES, TEXTURES, cardConfigSchema, defaultConfig } from '@/lib/cards/catalog';
import { SAMPLES, isSampleId, sampleUrl, themeSample } from '@/lib/cards/samples';

describe('marketing samples', () => {
    it('only renders ids from the fixed list', () => {
        expect(isSampleId('theme-iron-tech')).toBe(true);
        expect(isSampleId('__proto__')).toBe(false);
        expect(isSampleId('constructor')).toBe(false);
        expect(isSampleId('anything-else')).toBe(false);
    });

    it('uses the original card designs, and every sample is a valid config', () => {
        for (const [id, s] of Object.entries(SAMPLES)) {
            expect(['classic', 'versus'], id).toContain(s.template);
            const parsed = cardConfigSchema.safeParse(
                defaultConfig({ usernames: s.users, platform: s.platform, year: 2026, template: s.template, palette: s.palette, font: s.font }),
            );
            expect(parsed.success, id).toBe(true);
        }
    });

    it('maps a palette to its theme sample and builds a stable url', () => {
        expect(themeSample('thunder')).toBe('theme-thunder');
        expect(themeSample('not-a-theme')).toBeNull();
        expect(sampleUrl('theme-thunder', 2026, 480)).toBe('/api/cards/sample/theme-thunder?y=2026&w=480');
    });
});

describe('textures', () => {
    it('covers the art of every theme', () => {
        const ids = new Set(TEXTURES.map((t) => t.id));
        for (const p of PALETTES) expect(ids.has(p.pattern), p.id).toBe(true);
    });

    it('is optional, accepts known textures and rejects anything else', () => {
        const base = defaultConfig({ usernames: ['torvalds'], platform: 'github', year: 2026 });
        expect(cardConfigSchema.parse(base).texture).toBeUndefined();
        expect(cardConfigSchema.parse({ ...base, texture: 'lightning' }).texture).toBe('lightning');
        expect(cardConfigSchema.safeParse({ ...base, texture: 'marvel' }).success).toBe(false);
    });
});
