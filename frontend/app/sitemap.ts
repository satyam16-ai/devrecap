import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/site';

const PAGES = ['', '/battle','/leaderboard', '/contact', '/terms', '/privacy-policy', '/refund', '/shipping'];
const FEATURED = ['torvalds', 'gaearon', 'shadcn', 'leerob'];

export default function sitemap(): MetadataRoute.Sitemap {
    const now = new Date();
    return [
        ...PAGES.map((p) => ({ url: `${SITE_URL}${p}`, lastModified: now, changeFrequency: 'weekly' as const, priority: p === '' ? 1 : 0.5 })),
        ...FEATURED.map((u) => ({ url: `${SITE_URL}/u/github/${u}`, lastModified: now, changeFrequency: 'daily' as const, priority: 0.6 })),
    ];
}
