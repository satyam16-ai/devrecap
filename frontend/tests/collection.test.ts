import { test, expect } from 'vitest';
import { collection, TEMPLATES, defaultConfig, PALETTES, cardConfigSchema } from '@/lib/cards/catalog';
import { showcase, example } from '@/lib/cards/showcase';
import { renderCard, rendererVersion } from '@/lib/cards/render';
import sharp from 'sharp';
import { mkdir, writeFile } from 'node:fs/promises';

test('unique edition presets and sufficient themes', () => {
    expect(new Set(collection.map((t) => t.id)).size).toBeGreaterThanOrEqual(14);
    expect(PALETTES.length).toBeGreaterThanOrEqual(40);
});
for (const t of collection)
    test(t.id + ' renders feeds, stories and both platforms', async () => {
        const sample = await showcase(t.id, 2026);
        for (const platform of ['github', 'leetcode'] as const) {
            const stats = await Promise.all(sample.inputs.stats.map((_, i) => example(2026, i, platform)));
            for (const format of ['card', 'story'] as const) {
                const config = cardConfigSchema.parse({ ...sample.config, format, platform });
                const png = await renderCard(config, { stats, bgImage: null }, false);
                expect(await sharp(png).metadata()).toMatchObject({ width: 1080, height: format === 'card' ? 1350 : 1920 });
                if (process.env.CARD_PROOFS && sample.config.platform === platform) {
                    const dir = process.env.CARD_PROOFS;
                    await mkdir(dir, { recursive: true });
                    await writeFile(dir + '/' + t.id + '-' + format + '.png', png);
                    if (format === 'card')
                        await sharp(png)
                            .resize(720)
                            .webp({ quality: 89 })
                            .toFile(dir + '/' + t.id + '.webp');
                }
            }
        }
    });
test('edge case cards handle missing avatars, empty years, long names, large numbers and optional layers', async () => {
    const { config, inputs } = await showcase('orbit', 2026);
    const [s] = inputs.stats;
    const blank = {
        ...s,
        total: 0,
        name: 'A very long developer name with punctuation and spaces',
        username: 'a'.repeat(39),
        avatarUrl: '',
        breakdown: [],
        badges: [],
        highlights: [],
        days: s.days.map((d) => ({ ...d, count: 0 })),
        activeDays: 0,
        longestStreak: 0,
    };
    for (const activity of ['monthly', 'line', 'bar'] as const) {
        const bytes = await renderCard(
            {
                ...config,
                activity,
                metric: 'consistency',
                border: 'corners',
                quote: 'W'.repeat(100),
                about: 'M'.repeat(80),
                accent: '#fabcde',
                elite: true,
            },
            { stats: [{ ...blank, total: activity === 'line' ? 999999999 : 0 }], bgImage: null },
            true,
        );
        expect(await sharp(bytes).metadata()).toMatchObject({ width: 1080, height: 1350 });
    }
});
for (const t of TEMPLATES.filter((t) => !t.preset))
    test(t.id + ' keeps both original purchase sizes for both platforms', async () => {
        for (const platform of ['github', 'leetcode'] as const) {
            const stats = await Promise.all((t.kind === 'battle' ? [0, 1] : [0]).map((i) => example(2025, i, platform)));
            for (const format of ['card', 'story'] as const) {
                const config = defaultConfig({
                    usernames: stats.map((s) => s.username),
                    platform,
                    year: 2025,
                    template: t.id,
                    format,
                });
                expect(rendererVersion(config)).toBe(3);
                const png = await renderCard(config, { stats, bgImage: null }, false);
                expect(await sharp(png).metadata()).toMatchObject({ width: 1080, height: format === 'story' ? 1920 : 1350 });
            }
        }
    });
