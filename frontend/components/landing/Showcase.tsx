'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, ArrowUpRight } from '@phosphor-icons/react';
import { PALETTES, THEME_GROUPS } from '@/lib/cards/catalog';
import { SAMPLES, sampleUrl, themeSample, type SampleId } from '@/lib/cards/samples';
import { CardImage } from '@/components/cards/CardImage';

// Hero fan: the original Classic card in a rotation of themes, with real public profiles
const FAN: SampleId[] = [
    'theme-iron-tech',
    'theme-thunder',
    'theme-web-weaver',
    'theme-cosmic',
    'theme-night-claw',
    'theme-sorcerer',
    'theme-comic-pop',
];
const ROTATE_MS = 4200;

const paletteOf = (id: SampleId) => PALETTES.find((p) => p.id === SAMPLES[id].palette);

export function Showcase({ year }: { year: number }) {
    const [front, setFront] = useState(0);
    const [paused, setPaused] = useState(false);
    const [visible, setVisible] = useState(true);
    const touch = useRef(0);
    const box = useRef<HTMLDivElement>(null);
    function move(delta: number) {
        setFront((f) => (f + delta + FAN.length) % FAN.length);
    }

    // Turn to the next theme on its own, unless the visitor is looking closely or prefers less motion
    useEffect(() => {
        const el = box.current;
        if (!el) return;
        const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.3 });
        io.observe(el);
        return () => io.disconnect();
    }, []);
    useEffect(() => {
        if (paused || !visible || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        const t = window.setInterval(() => {
            if (!document.hidden) setFront((f) => (f + 1) % FAN.length);
        }, ROTATE_MS);
        return () => window.clearInterval(t);
    }, [paused, visible]);

    const current = FAN[front];
    return (
        <div
            className="fan-wrap"
            ref={box}
            onFocusCapture={() => setPaused(true)}
            onBlurCapture={() => setPaused(false)}
        >
            <div
                className="fan"
                onTouchStart={(e) => {
                    setPaused(true);
                    touch.current = e.touches[0].clientX;
                }}
                onTouchEnd={(e) => {
                    const delta = touch.current - e.changedTouches[0].clientX;
                    if (Math.abs(delta) > 35) move(Math.sign(delta));
                }}
                onPointerEnter={(e) => e.pointerType === 'mouse' && setPaused(true)}
                onPointerMove={(e) => {
                    if (e.pointerType !== 'mouse') return;
                    const r = e.currentTarget.getBoundingClientRect();
                    const s = e.currentTarget.style;
                    s.setProperty('--turn', (e.clientX - r.left - r.width / 2) / 67 + 'deg');
                    s.setProperty('--tip', (r.height / 2 - e.clientY + r.top) / 63 + 'deg');
                    s.setProperty('--gx', ((e.clientX - r.left) / r.width) * 100 + '%');
                    s.setProperty('--gy', ((e.clientY - r.top) / r.height) * 100 + '%');
                }}
                onPointerLeave={(e) => {
                    const s = e.currentTarget.style;
                    ['--turn', '--tip', '--gx', '--gy'].forEach((k) => s.removeProperty(k));
                    setPaused(false);
                }}
            >
                {FAN.map((id, i) => {
                    const n = (i - front + FAN.length) % FAN.length;
                    const side = n === 0 ? 'front' : n === 1 ? 'right' : n === FAN.length - 1 ? 'left' : 'away';
                    return side === 'away' ? null : (
                        <button
                            key={id}
                            className={'print ' + side}
                            onClick={() => move(n === FAN.length - 1 ? -1 : n === 0 ? 1 : 1)}
                            aria-label={side === 'left' ? 'Previous theme' : 'Next theme'}
                            tabIndex={side === 'front' ? -1 : 0}
                        >
                            <CardImage
                                priority={n <= 1 || n === FAN.length - 1}
                                src={sampleUrl(id, year)}
                                alt={`Classic card in the ${paletteOf(id)?.name} theme for @${SAMPLES[id].users[0]}`}
                            />
                        </button>
                    );
                })}
            </div>
            <div className="fan-caption">
                <button aria-label="Previous theme" onClick={() => move(-1)}>
                    <ArrowLeft />
                </button>
                <span aria-live="polite">
                    {paletteOf(current)?.name} <span> / @{SAMPLES[current].users[0]}</span>
                </span>
                <button aria-label="Next theme" onClick={() => move(1)}>
                    <ArrowRight />
                </button>
            </div>
        </div>
    );
}

// Theme gallery: the same Classic card across every collection
export function Gallery({ year }: { year: number }) {
    const [group, setGroup] = useState<string>('hero');
    const themes = PALETTES.filter((p) => p.group === group);
    const featured = themes.flatMap((p) => {
        const id = themeSample(p.id);
        return id ? [{ id, palette: p }] : [];
    });
    return (
        <section className="section wrap themes" id="templates">
            <div data-reveal>
                <h2>Pick your theme.</h2>
                <p>
                    One card, {PALETTES.length} worlds. Superhero-style themes, anime and games, luxury metals and quiet
                    minimal looks.
                </p>
            </div>
            <div className="filters" role="group" aria-label="Theme collection">
                {THEME_GROUPS.map((g) => (
                    <button key={g.id} aria-pressed={group === g.id} onClick={() => setGroup(g.id)}>
                        {g.name}
                    </button>
                ))}
            </div>
            <div className="shelf theme-shelf" key={group}>
                {featured.slice(0, 4).map(({ id, palette }) => (
                    <Link key={id} href={'/create?c=' + palette.id}>
                        <CardImage src={sampleUrl(id, year)} alt={`Classic card in the ${palette.name} theme`} />
                        <h3>
                            {palette.name}
                            <ArrowUpRight />
                        </h3>
                        <small>@{SAMPLES[id].users[0]}</small>
                    </Link>
                ))}
            </div>
            <div className="swatches">
                {themes.map((p) => (
                    <Link key={p.id} href={'/create?c=' + p.id}>
                        <span style={{ background: 'linear-gradient(135deg,' + [p.bg[0], p.heat[1], p.accent].join(',') + ')' }} />
                        {p.name}
                    </Link>
                ))}
            </div>
        </section>
    );
}
