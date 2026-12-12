import localFont from 'next/font/local';
const outfit = localFont({ src: '../../assets/fonts/outfit-700.ttf', preload: false });
const space = localFont({ src: '../../assets/fonts/space-700.ttf', preload: false });
const fira = localFont({ src: '../../assets/fonts/fira-400.ttf', preload: false });
const pixel = localFont({ src: '../../assets/fonts/pixel-400.ttf', preload: false });
const playfair = localFont({ src: '../../assets/fonts/playfair-700.ttf', preload: false });
const jetbrains = localFont({ src: '../../assets/fonts/jetbrains-700.ttf', preload: false });
const bricolage = localFont({ src: '../../assets/fonts/bricolage-600.ttf', preload: false });
const anton = localFont({ src: '../../assets/fonts/anton-400.ttf', preload: false });
const bangers = localFont({ src: '../../assets/fonts/bangers-400.ttf', preload: false });
export const FONT_CLASS: Record<string, string> = {
    geist: 'font-sans',
    'geist-mono': 'font-mono',
    outfit: outfit.className,
    space: space.className,
    fira: fira.className,
    pixel: pixel.className,
    playfair: playfair.className,
    jetbrains: jetbrains.className,
    bricolage: bricolage.className,
    anton: anton.className,
    comic: bangers.className,
};
