import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import Script from 'next/script';
import { AuthProvider } from '@/components/auth/AuthProvider';
import { OfferStrip } from '@/components/site/OfferStrip';
import { Track } from '@/components/site/Track';
import { GA_ID, SITE_NAME, SITE_URL } from '@/lib/site';
import './globals.css';
import './v4.css';
import './spot.css';
import './studio.css';
import './landing.css';

const geistSans = localFont({
    variable: '--font-geist-sans',
    src: [
        { path: '../assets/fonts/geist-400.ttf', weight: '400' },
        { path: '../assets/fonts/geist-500.ttf', weight: '500' },
        { path: '../assets/fonts/geist-600.ttf', weight: '600' },
        { path: '../assets/fonts/geist-700.ttf', weight: '700' },
        { path: '../assets/fonts/geist-800.ttf', weight: '800' },
    ],
});
const geistMono = localFont({ variable: '--font-geist-mono', src: '../assets/fonts/geist-mono-400.ttf', preload: false });
const description =
    'Turn your GitHub or LeetCode year into a beautiful recap card. Free live preview, HD download when you love it.';

export const metadata: Metadata = {
    metadataBase: new URL(SITE_URL),
    title: {
        default: `${SITE_NAME} · Your year in code, as a card`,
        template: `%s · ${SITE_NAME}`,
    },
    description,
    keywords: [
        'GitHub wrapped',
        'GitHub year in review',
        'developer recap',
        'contribution graph',
        'LeetCode stats',
        'GitHub stats card',
    ],
    authors: [{ name: 'Satyam Tiwari', url: 'https://github.com/satyam16-ai' }],
    openGraph: {
        type: 'website',
        siteName: SITE_NAME,
        url: SITE_URL,
        title: `${SITE_NAME} · Your year in code, as a card`,
        description,
    },
    twitter: { card: 'summary_large_image', title: `${SITE_NAME} · Your year in code, as a card`, description },
    alternates: { canonical: '/' },
};

export const viewport: Viewport = {
    themeColor: '#0a0a0b',
    colorScheme: 'dark',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
    return (
        <html lang="en" className={`${geistSans.variable} ${geistMono.variable}`}>
            <body suppressHydrationWarning>
                <a
                    href="#main"
                    className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-[100] focus:rounded-full focus:bg-volt focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-volt-ink"
                >
                    Skip to content
                </a>
                <AuthProvider>
                    <OfferStrip />
                    {children}
                </AuthProvider>
                <Track />
                {process.env.NODE_ENV === 'production' && (
                    <>
                        <Script src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`} strategy="afterInteractive" />
                        <Script id="ga" strategy="afterInteractive">
                            {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${GA_ID}');`}
                        </Script>
                    </>
                )}
            </body>
        </html>
    );
}
