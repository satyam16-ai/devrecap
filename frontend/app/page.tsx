import Link from 'next/link';
import { ArrowRight, Check, DownloadSimple, PaintBrush, Sword, UserCircle } from '@phosphor-icons/react/ssr';
import { SiteHeader } from '@/components/site/SiteHeader';
import { SiteFooter } from '@/components/site/SiteFooter';
import { StartForm } from '@/components/landing/StartForm';
import { Reveal } from '@/components/landing/Reveal';
import { CardImage } from '@/components/cards/CardImage';
import { sampleCardUrl } from '@/lib/cards/urls';
import { currentYear } from '@/lib/stats/derive';
import { PRICE_LABEL } from '@/lib/pricing';

// Static, but re-rendered hourly so the sample cards move to the new year on 1 January.
export const revalidate = 3600;

const GALLERY = [
    { template: 'pulse', name: 'Pulse', blurb: 'Big number, full-year heatmap', users: ['sindresorhus'], palette: 'glacier', font: 'geist' },
    { template: 'bento', name: 'Bento', blurb: 'Your year in tiles', users: ['shadcn'], palette: 'ember', font: 'bricolage' },
    { template: 'terminal', name: 'Terminal', blurb: 'Straight from the CLI', users: ['lee215'], platform: 'leetcode' as const, palette: 'moss', font: 'geist-mono' },
    { template: 'poster', name: 'Poster', blurb: 'Type first, built to be seen', users: ['leerob'], palette: 'cobalt', font: 'anton' },
];

const LEGENDS = [
    { user: 'torvalds', name: 'Linus Torvalds', note: 'Creator of Linux and Git', palette: 'carbon', template: 'poster', font: 'playfair' },
    { user: 'gaearon', name: 'Dan Abramov', note: 'React core alumnus', palette: 'volt', template: 'pulse', font: 'geist' },
    { user: 'shadcn', name: 'shadcn', note: 'Creator of shadcn/ui', palette: 'daylight', template: 'bento', font: 'geist' },
    { user: 'leerob', name: 'Lee Robinson', note: 'Developer educator', palette: 'aurora', template: 'terminal', font: 'geist-mono' },
];

const FAQ = [
    {
        q: 'Is the preview really free?',
        a: 'Yes. Try every template, palette and typeface as often as you like. Previews carry a watermark; the HD download does not.',
    },
    {
        q: `What do I get for ${PRICE_LABEL}?`,
        a: 'One full-resolution PNG of the exact card you designed, with no watermark: 1080 x 1350 for feeds or 1080 x 1920 for stories. It stays in your account, so you can download it again later.',
    },
    {
        q: 'Do you need access to my GitHub account?',
        a: 'No. We only read your public profile and public contribution graph. Private contributions show up only if you have turned on "Include private contributions" in your GitHub profile settings.',
    },
    {
        q: 'Why does my LeetCode heatmap look emptier than expected?',
        a: 'Some LeetCode profiles hide their yearly calendar. When that happens we fall back to your recent public submission history, which covers roughly the last twelve months.',
    },
    {
        q: 'How do I pay?',
        a: 'Through Razorpay: UPI, cards, net banking and popular wallets. We never see or store your card details.',
    },
    {
        q: 'What if the payment goes through but the download fails?',
        a: 'Every paid card is saved under My cards, and we double-check payments with Razorpay, so you can download it again from any device. If something still goes wrong, email us and we will fix it or refund you.',
    },
];

export default function Home() {
    const year = currentYear();

    return (
        <>
            <SiteHeader />
            <main id="main">
                {/* Hero */}
                <section className="relative overflow-hidden">
                    <div
                        aria-hidden
                        className="pointer-events-none absolute -right-40 -top-40 size-[720px] rounded-full bg-[radial-gradient(closest-side,rgba(212,255,58,0.10),transparent)]"
                    />
                    <div className="mx-auto grid max-w-[1240px] items-center gap-14 px-5 pb-20 pt-12 md:px-8 lg:min-h-[calc(100dvh-64px)] lg:grid-cols-[1.05fr_1fr] lg:gap-10 lg:pb-16 lg:pt-10">
                        <div className="rise">
                            <h1 className="max-w-[12ch] text-[44px] font-semibold leading-[1.02] tracking-[-0.045em] sm:text-6xl lg:text-[72px]">
                                Your year in code, on one card.
                            </h1>
                            <p className="mt-6 max-w-[44ch] text-lg leading-relaxed text-fg-muted">
                                Type a GitHub or LeetCode username. Get a recap card with your heatmap, streaks and stats, ready to post.
                            </p>
                            <StartForm className="mt-9" />
                        </div>

                        <div className="rise rise-delay relative mx-auto w-full max-w-[460px] lg:mr-0">
                            <div className="relative">
                                <div className="absolute -left-10 top-10 hidden w-[78%] -rotate-[7deg] opacity-80 sm:block">
                                    <CardImage
                                        src={sampleCardUrl({ users: ['torvalds'], template: 'bento', palette: 'ember', font: 'bricolage', year })}
                                        alt="Sample Bento card for torvalds in the Ember palette"
                                        className="shadow-[0_40px_80px_-30px_rgba(0,0,0,0.9)]"
                                    />
                                </div>
                                <CardImage
                                    priority
                                    src={sampleCardUrl({ users: ['gaearon'], template: 'pulse', palette: 'volt', font: 'geist', year })}
                                    alt={`Sample Pulse card showing gaearon's ${year} GitHub year`}
                                    className="relative rotate-[2deg] ring-1 ring-white/10 shadow-[0_50px_100px_-30px_rgba(0,0,0,0.95)] sm:ml-14"
                                />
                            </div>
                        </div>
                    </div>
                </section>

                {/* Template gallery: horizontal scroll-snap row */}
                <section id="templates" className="scroll-mt-20 border-t border-line py-24">
                    <div className="mx-auto max-w-[1240px] px-5 md:px-8">
                        <Reveal>
                            <h2 className="max-w-[18ch] text-4xl font-semibold leading-[1.05] tracking-[-0.035em] md:text-5xl">
                                Four layouts, ten palettes, six typefaces.
                            </h2>
                            <p className="mt-4 max-w-[52ch] text-fg-muted">
                                Mix them however you like, switch between feed and story sizes, add your own photo and a short line about your year.
                            </p>
                        </Reveal>
                    </div>
                    <div className="mt-12 flex snap-x snap-mandatory gap-5 overflow-x-auto px-5 pb-4 [scrollbar-width:none] md:px-8 xl:mx-auto xl:max-w-[1240px] xl:overflow-visible">
                        {GALLERY.map((g, i) => (
                            <Reveal key={g.template} delay={i * 0.06} className="w-[72vw] max-w-[290px] shrink-0 snap-start xl:w-auto xl:max-w-none xl:flex-1">
                                <Link href={`/create?u=${g.users[0]}&p=${g.platform ?? 'github'}&t=${g.template}&c=${g.palette}`} className="group block rounded-[var(--radius-tile)]">
                                    <CardImage
                                        src={sampleCardUrl({ users: g.users, platform: g.platform, template: g.template, palette: g.palette, font: g.font, year })}
                                        alt={`${g.name} template sample`}
                                        className="ring-1 ring-white/5 transition duration-500 group-hover:-translate-y-1 group-hover:ring-white/15"
                                    />
                                    <div className="mt-4 flex items-baseline justify-between gap-3">
                                        <h3 className="font-medium">{g.name}</h3>
                                        <span className="text-sm text-fg-subtle">{g.platform === 'leetcode' ? 'LeetCode' : 'GitHub'}</span>
                                    </div>
                                    <p className="mt-1 text-sm text-fg-muted">{g.blurb}</p>
                                </Link>
                            </Reveal>
                        ))}
                    </div>
                </section>

                {/* How it works: sticky heading, stacked rows */}
                <section className="border-t border-line py-24">
                    <div className="mx-auto grid max-w-[1240px] gap-12 px-5 md:px-8 lg:grid-cols-[0.9fr_1.1fr]">
                        <div className="lg:sticky lg:top-28 lg:self-start">
                            <Reveal>
                                <h2 className="max-w-[14ch] text-4xl font-semibold leading-[1.05] tracking-[-0.035em] md:text-5xl">
                                    From username to post in a minute.
                                </h2>
                            </Reveal>
                        </div>
                        <ol className="flex flex-col gap-4">
                            {[
                                {
                                    icon: UserCircle,
                                    title: 'Enter your username',
                                    body: 'We pull your public GitHub contributions or LeetCode submissions for any year since you joined.',
                                },
                                {
                                    icon: PaintBrush,
                                    title: 'Make it yours',
                                    body: 'Pick a layout, palette and typeface. Toggle what shows, upload a background photo, add a quote.',
                                },
                                {
                                    icon: DownloadSimple,
                                    title: 'Download in HD',
                                    body: `Happy with the preview? Pay ${PRICE_LABEL} and get the full-resolution card without the watermark.`,
                                },
                            ].map((s, i) => (
                                <Reveal key={s.title} delay={i * 0.08}>
                                    <li className="flex gap-5 rounded-[var(--radius-surface)] border border-line bg-ink-900 p-6 md:p-8">
                                        <span className="grid size-11 shrink-0 place-items-center rounded-full bg-ink-800 text-volt">
                                            <s.icon size={22} weight="duotone" />
                                        </span>
                                        <div>
                                            <h3 className="text-xl font-medium tracking-tight">{s.title}</h3>
                                            <p className="mt-2 max-w-[48ch] leading-relaxed text-fg-muted">{s.body}</p>
                                        </div>
                                    </li>
                                </Reveal>
                            ))}
                        </ol>
                    </div>
                </section>

                {/* Hall of Fame: staggered row */}
                <section id="hall-of-fame" className="scroll-mt-20 border-t border-line py-24">
                    <div className="mx-auto max-w-[1240px] px-5 md:px-8">
                        <Reveal>
                            <h2 className="text-4xl font-semibold leading-[1.05] tracking-[-0.035em] md:text-5xl">Hall of Fame</h2>
                            <p className="mt-4 max-w-[50ch] text-fg-muted">
                                Live {year} cards for a few developers whose work most of us run every day.
                            </p>
                        </Reveal>
                        <div className="mt-14 grid grid-cols-2 gap-x-5 gap-y-10 lg:grid-cols-4">
                            {LEGENDS.map((l, i) => (
                                <Reveal key={l.user} delay={i * 0.07} className={i % 2 === 1 ? 'lg:mt-16' : ''}>
                                    <Link href={`/u/github/${l.user}`} className="group block rounded-[var(--radius-tile)]">
                                        <CardImage
                                            src={sampleCardUrl({ users: [l.user], template: l.template, palette: l.palette, font: l.font, year })}
                                            alt={`${l.name}'s ${year} recap card`}
                                            className="ring-1 ring-white/5 transition duration-500 group-hover:-translate-y-1 group-hover:ring-white/15"
                                        />
                                        <h3 className="mt-4 font-medium">{l.name}</h3>
                                        <p className="mt-0.5 text-sm text-fg-muted">{l.note}</p>
                                    </Link>
                                </Reveal>
                            ))}
                        </div>
                    </div>
                </section>

                {/* Battle teaser: full-bleed band */}
                <section className="border-t border-line bg-ink-900">
                    <div className="mx-auto grid max-w-[1240px] items-center gap-12 px-5 py-24 md:px-8 lg:grid-cols-[1fr_1fr]">
                        <Reveal className="order-2 mx-auto w-full max-w-[440px] lg:order-1">
                            <CardImage
                                src={sampleCardUrl({ users: ['shadcn', 'leerob'], template: 'versus', palette: 'volt', font: 'geist', year })}
                                alt={`Battle card comparing shadcn and leerob in ${year}`}
                                className="ring-1 ring-white/10 shadow-[0_50px_100px_-40px_rgba(0,0,0,0.95)]"
                            />
                        </Reveal>
                        <Reveal delay={0.1} className="order-1 lg:order-2">
                            <Sword size={32} weight="duotone" className="text-volt" />
                            <h2 className="mt-5 max-w-[14ch] text-4xl font-semibold leading-[1.05] tracking-[-0.035em] md:text-5xl">
                                Settle it with a battle card.
                            </h2>
                            <p className="mt-5 max-w-[44ch] text-lg leading-relaxed text-fg-muted">
                                Put two developers side by side: contributions, streaks, active days and more, scored round by round.
                            </p>
                            <Link
                                href="/battle"
                                className="group mt-8 inline-flex h-12 items-center gap-2 rounded-full border border-line-strong bg-ink-850 px-6 font-medium transition hover:border-fg-subtle active:scale-[0.98]"
                            >
                                Start a battle
                                <ArrowRight size={18} weight="bold" className="transition-transform group-hover:translate-x-0.5" />
                            </Link>
                        </Reveal>
                    </div>
                </section>

                {/* Pricing: one wide panel */}
                <section id="pricing" className="scroll-mt-20 border-t border-line py-24">
                    <div className="mx-auto max-w-[1240px] px-5 md:px-8">
                        <Reveal>
                            <div className="grid overflow-hidden rounded-[var(--radius-surface)] border border-line md:grid-cols-[0.9fr_1.1fr]">
                                <div className="relative flex flex-col justify-between gap-10 bg-volt p-8 text-volt-ink md:p-12">
                                    <div>
                                        <p className="text-sm font-medium uppercase tracking-[0.14em] opacity-70">Pricing</p>
                                        <h2 className="mt-4 max-w-[12ch] text-4xl font-semibold leading-[1.02] tracking-[-0.04em] md:text-5xl">
                                            Preview free. Pay per card.
                                        </h2>
                                    </div>
                                    <div className="flex items-end gap-3">
                                        <span className="text-7xl font-semibold leading-none tracking-[-0.05em] md:text-8xl">{PRICE_LABEL}</span>
                                        <span className="pb-2 text-sm font-medium opacity-70">per HD card</span>
                                    </div>
                                </div>
                                <div className="bg-ink-900 p-8 md:p-12">
                                    <ul className="flex flex-col gap-5">
                                        {[
                                            'Unlimited free previews of every template and palette',
                                            'Full-resolution PNG, 1080 x 1350 or 1080 x 1920',
                                            'No watermark on the downloaded card',
                                            'Saved to your account, download again any time',
                                            'UPI, cards and net banking through Razorpay',
                                        ].map((f) => (
                                            <li key={f} className="flex gap-3.5">
                                                <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-ink-800 text-volt">
                                                    <Check size={14} weight="bold" />
                                                </span>
                                                <span className="text-fg/90">{f}</span>
                                            </li>
                                        ))}
                                    </ul>
                                    <p className="mt-8 text-sm text-fg-subtle">No subscription. You only pay for the cards you download.</p>
                                </div>
                            </div>
                        </Reveal>
                    </div>
                </section>

                {/* FAQ */}
                <section className="border-t border-line py-24">
                    <div className="mx-auto grid max-w-[1240px] gap-10 px-5 md:px-8 lg:grid-cols-[0.9fr_1.1fr]">
                        <Reveal>
                            <h2 className="text-4xl font-semibold leading-[1.05] tracking-[-0.035em] md:text-5xl">Questions</h2>
                        </Reveal>
                        <div className="divide-y divide-line border-y border-line">
                            {FAQ.map((f) => (
                                <details key={f.q} className="group py-1">
                                    <summary className="flex cursor-pointer list-none items-center justify-between gap-6 rounded-lg py-5 text-lg font-medium [&::-webkit-details-marker]:hidden">
                                        {f.q}
                                        <span
                                            aria-hidden
                                            className="grid size-8 shrink-0 place-items-center rounded-full border border-line text-fg-muted transition group-open:rotate-45 group-open:border-volt group-open:text-volt"
                                        >
                                            +
                                        </span>
                                    </summary>
                                    <p className="max-w-[60ch] pb-6 leading-relaxed text-fg-muted">{f.a}</p>
                                </details>
                            ))}
                        </div>
                    </div>
                </section>
            </main>
            <SiteFooter />
        </>
    );
}
