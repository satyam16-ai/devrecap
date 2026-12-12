import Link from 'next/link';
import clsx from 'clsx';

/*
  DevRecap mark: six contribution cells climbing a step, getting hotter as they rise.
  The top cell is the Volt "today" cell. Geometry on a 24-unit grid, 6u cells, 1.5u gaps.
*/
const CELLS: { x: number; y: number; o: number }[] = [
    { x: 1.5, y: 16.5, o: 0.26 },
    { x: 9, y: 16.5, o: 0.46 },
    { x: 16.5, y: 16.5, o: 0.7 },
    { x: 9, y: 9, o: 0.46 },
    { x: 16.5, y: 9, o: 0.7 },
];

export function LogoMark({ className, title }: { className?: string; title?: string }) {
    return (
        <svg viewBox="0 0 24 24" className={className} role={title ? 'img' : undefined} aria-hidden={title ? undefined : true}>
            {title ? <title>{title}</title> : null}
            {CELLS.map((c) => (
                <rect key={`${c.x}-${c.y}`} x={c.x} y={c.y} width="6" height="6" rx="1.6" fill="currentColor" opacity={c.o} />
            ))}
            <rect x="16.5" y="1.5" width="6" height="6" rx="1.6" fill="#D4FF3A" />
        </svg>
    );
}

export function Logo({ className, href = '/' }: { className?: string; href?: string | null }) {
    const inner = (
        <span className={clsx('inline-flex items-center gap-2 text-fg', className)}>
            <LogoMark className="size-8 text-volt" />
            <span translate="no" className="text-[23px] font-bold tracking-[-0.055em]">DevRecap</span>
        </span>
    );
    if (!href) return inner;
    return (
        <Link href={href} aria-label="DevRecap home" className="rounded-full">
            {inner}
        </Link>
    );
}
