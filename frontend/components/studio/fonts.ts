import { Anton, Bricolage_Grotesque, Playfair_Display, Press_Start_2P } from 'next/font/google';

// Only used to show each typeface option in its own face inside the studio
const bricolage = Bricolage_Grotesque({ subsets: ['latin'], weight: '600', preload: false, display: 'swap' });
const playfair = Playfair_Display({ subsets: ['latin'], weight: '700', preload: false, display: 'swap' });
const anton = Anton({ subsets: ['latin'], weight: '400', preload: false, display: 'swap' });
const pixel = Press_Start_2P({ subsets: ['latin'], weight: '400', preload: false, display: 'swap' });

export const FONT_CLASS: Record<string, string> = {
    geist: 'font-sans font-semibold',
    'geist-mono': 'font-mono font-medium',
    bricolage: bricolage.className,
    playfair: playfair.className,
    anton: anton.className,
    pixel: `${pixel.className} text-[10px]`,
};
