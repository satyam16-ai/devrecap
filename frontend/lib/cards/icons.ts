import 'server-only';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

// Phosphor icons (fill weight, MIT) bundled in assets/icons, drawn into cards as images
export const ICONS = ['github-logo', 'code', 'trophy', 'seal-check', 'fire', 'star', 'calendar-blank', 'trend-up', 'lightning', 'crown', 'sword', 'git-pull-request'] as const;
export type IconName = (typeof ICONS)[number];

const DIR = path.join(process.cwd(), 'assets', 'icons');
const markup = new Map<IconName, string>();
let loading: Promise<void> | null = null;

// Call once before rendering; templates then read icons synchronously
export function loadIcons(): Promise<void> {
    if (!loading) {
        loading = Promise.all(
            ICONS.map(async (name) => {
                markup.set(name, await readFile(path.join(DIR, `${name}.svg`), 'utf8'));
            }),
        ).then(() => undefined);
        loading.catch(() => (loading = null));
    }
    return loading;
}

const urls = new Map<string, string>();

export function iconUrl(name: IconName, color: string): string {
    const key = `${name}|${color}`;
    let url = urls.get(key);
    if (!url) {
        const svg = (markup.get(name) ?? '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"/>').replace(/currentColor/g, color);
        url = `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
        urls.set(key, url);
    }
    return url;
}
