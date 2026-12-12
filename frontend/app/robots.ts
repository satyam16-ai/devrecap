import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/site';

export default function robots(): MetadataRoute.Robots {
    return {
        rules: [{ userAgent: '*', allow: '/', disallow: ['/api/', '/create', '/purchases','/admin','/my-bids'] }],
        sitemap: `${SITE_URL}/sitemap.xml`,
    };
}
