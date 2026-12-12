import type { Palette } from './catalog';
import { mix } from './color';

// All the engraved lines, stars and terrain are generated from the edition and palette.
export function artwork(id: string, p: Palette, h: number) {
    let state = [...(p.id + id)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 42);
    function random() {
        state = (Math.imul(1664525, state) + 1013904223) >>> 0;
        return state / 4294967296;
    }
    const repeat = (n: number, f: (i: number) => string) => Array.from({ length: n }, (_, i) => f(i)).join('');
    const a = p.accent,
        b = p.bg[1],
        ink = p.text,
        other = p.vs[1];
    const stars = repeat(330, (i) => {
        const x = Math.floor(random() * 1080),
            y = Math.floor(random() * h),
            r = i % 20 === 0 ? 11 : 1 + random() * 2;
        return i % 20 === 0
            ? `<path d="M${x} ${y - r}l2 9 9 2 -9 2 -2 9 -2 -9 -9 -2 9 -2Z" fill="white"/>`
            : `<circle cx="${x}" cy="${y}" r="${r}" fill="white" opacity="${random()}"/>`;
    });
    const terrain = repeat(7, (i) => {
        let y = 0;
        const pts = repeat(136, (j) => {
            y = 0.68 * y + random() * 34 - 17;
            const x = j * 8;
            return `L${x} ${Math.round(616 + i * 41 + Math.sin(j * 0.06 + i) * 45 + Math.cos(j * 0.14 + i) * 32 + y - 0.21 * Math.abs(x - 540))}`;
        });
        return `<path d="M0 920${pts}V925H0Z" fill="${mix(a, b, 0.29 + i * 0.116)}" stroke="${mix(a, b, i * 0.14)}" stroke-width="2"/>`;
    });
    const rays = repeat(
        130,
        (i) =>
            `<path transform="rotate(${(i * 360) / 130} 730 354)" d="M730 ${354 + random() * 198}l${random() * 24} 1290h-26Z" fill="${i % 3 ? ink : b}" opacity="${0.08 + random() * 0.36}"/>`,
    );
    const sun = `<circle cx="735" cy="362" r="236" fill="url(#planet)"/>`;
    const grid = repeat(27, (i) => `<path d="M0 ${i * 40}h1080M${i * 40} 0v1100" stroke="${a}" opacity=".15"/>`);
    const wire = repeat(55, (i) => {
        const x = random() * 1080,
            y = random() * 940;
        return `<path d="M${x} 0v${y}l120 120h200" fill="none" stroke="${a}" stroke-width="${(i % 4) + 1}" opacity=".26"/><circle cx="${x + 120}" cy="${y + 120}" r="6" fill="${a}"/>`;
    });
    const details: Record<string, string> = {
        orbit: `<rect width="1080" height="960" fill="url(#sky)"/>${stars}<circle cx="735" cy="362" r="440" fill="url(#halo)"/>${sun}<g transform="rotate(-22 735 362)" fill="none" stroke="white">${repeat(17, (i) => `<ellipse cx="735" cy="362" rx="${460 + 4 * i}" ry="${66 + i}" stroke-width="${i % 4 === 0 ? 4 : 1}" opacity="${i % 4 === 0 ? 0.63 : 0.35}"/>`)}</g><circle cx="371" cy="234" r="41" fill="url(#planet)"/>${terrain}`,
        signature: repeat(
            52,
            (i) =>
                `<path d="M-20 ${600 + i * 6} Q210 ${i * 14} 560 ${520 + i * 4}T1130 ${120 + i * 16}" stroke="${a}" fill="none" opacity=".65" stroke-width="3"/>`,
        ),
        obsidian: repeat(
            84,
            (i) =>
                `<ellipse cx="540" cy="424" rx="460" ry="157" transform="rotate(${i * 2.143} 540 424)" stroke="${a}" fill="none" opacity=".45" stroke-width="1.5"/>`,
        ),
        hologram:
            `<path d="M-100 860 Q540 -460 1180 250L1080 1030Z" fill="url(#foil)"/>` +
            repeat(
                80,
                (i) =>
                    `<path d="M-100 ${1000 - i * 6}Q500 ${-700 + i * 12} 1180 ${480 + i * 5}" stroke="white" opacity=".5" fill="none" stroke-width="2"/>`,
            ),
        circuit: grid + wire,
        cli:
            grid +
            repeat(
                23,
                (i) =>
                    `<path d="M${i * 50} 0v${300 + random() * 500}" stroke="${a}" stroke-dasharray="12 16" stroke-width="20" opacity=".12"/>`,
            ),
        minimal: `<circle cx="960" cy="280" r="320" fill="${a}" opacity=".16"/>`,
        tiles: grid,
        arcade:
            stars +
            sun +
            repeat(52, (i) => {
                const x = i * 22,
                    y = 380 + Math.round(random() * 12) * 24;
                return (
                    `<path d="M${x} ${y}h23v462h-23Z" fill="${b}"/>` +
                    repeat(
                        8,
                        (j) =>
                            `<rect x="${x + 3}" y="${y + j * 20 + 7}" width="11" height="9" fill="${a}" opacity="${random()}"/>`,
                    )
                );
            }),
        manga: rays + `<path d="M-30 600L1100 260 1090 515 -60 802Z" stroke="${b}" stroke-width="24" fill="${ink}"/>`,
        champion:
            `<path d="M0 0H330L1080 780V980L0 240Z" fill="${a}"/>` +
            repeat(13, (i) => `<path d="M${420 + i * 38} -5l880 910" stroke-width="12" stroke="${a}" opacity=".7"/>`),
        wrapped: repeat(
            12,
            (i) => `<circle cx="913" cy="468" r="${520 - i * 39}" fill="none" stroke="${i % 2 ? other : a}" stroke-width="30"/>`,
        ),
        duel: `<path d="M0 0H660L260 ${h}H0Z" fill="${a}" opacity=".25"/><path d="M1080 0H660L260 ${h}H1080Z" fill="${other}" opacity=".32"/>`,
        arena: stars + rays,
    };
    return (
        'data:image/svg+xml;base64,' +
        Buffer.from(
            `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="${h}" viewBox="0 0 1080 ${h}">
<defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="${b}"/><stop offset=".37" stop-color="${mix(a, b, 0.48)}"/><stop offset=".64" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>
<radialGradient id="halo"><stop stop-color="#fff"/><stop offset="1" stop-color="${a}" stop-opacity="0"/></radialGradient>
<radialGradient id="planet" cx=".68" cy=".78" r=".78"><stop stop-color="${b}"/><stop offset=".65" stop-color="${mix(a, b, 0.68)}"/><stop offset=".91" stop-color="${a}"/><stop offset=".99" stop-color="white"/></radialGradient>
<linearGradient id="foil" x2="1" y2="1"><stop stop-color="#ffafeb"/><stop offset=".3" stop-color="#9391ff"/><stop offset=".5" stop-color="${a}"/><stop offset=".7" stop-color="#ffdfaf"/><stop offset="1" stop-color="#97ecff"/></linearGradient></defs>
${details[id] || ''}</svg>`,
        ).toString('base64')
    );
}
