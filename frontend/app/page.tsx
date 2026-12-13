import Link from 'next/link';
import { ArrowRight, Check, ArrowUpRight } from '@phosphor-icons/react/ssr';
import { SiteHeader } from '@/components/site/SiteHeader';
import { SiteFooter } from '@/components/site/SiteFooter';
import { StartForm } from '@/components/landing/StartForm';
import { Showcase, Gallery } from '@/components/landing/Showcase';
import { CardImage } from '@/components/cards/CardImage';
import { LIST_LABEL, ON_OFFER, PRICE_LABEL } from '@/lib/pricing';
import { currentYear } from '@/lib/stats/derive';
import { HeroBoard } from '@/components/spotlight/HeroBoard';
import { ReplaySection } from '@/components/landing/YearReplay';
import { sampleUrl, type SampleId } from '@/lib/cards/samples';
export const revalidate = 3600;
const LEGENDS: { user: string; name: string; note: string; sample: SampleId }[] = [
    { user: 'torvalds', name: 'Linus Torvalds', note: 'Creator of Linux and Git', sample: 'legend-torvalds' },
    { user: 'gaearon', name: 'Dan Abramov', note: 'React core alumnus', sample: 'legend-gaearon' },
    { user: 'shadcn', name: 'shadcn', note: 'Creator of shadcn/ui', sample: 'legend-shadcn' },
    { user: 'leerob', name: 'Lee Robinson', note: 'Developer educator', sample: 'legend-leerob' },
];

const FAQ = [
    {
        q: 'Is the preview really free?',
        a: 'Yes. Try every theme, texture and typeface as often as you like. Previews carry a watermark. The HD download does not.',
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
        a: 'Through Razorpay with UPI, cards, net banking and popular wallets. We never see or store your card details.',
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
                <section className="cover">
                    {/* Half Spotlight bidding, half the card maker */}
                    <div className="hero duo wrap">
                        <div className="pitch">
                            <h1>
                                Your code in{' '}
                                <br />
                                the <em>spotlight.</em>
                            </h1>
                            <HeroBoard />
                        </div>
                        <div className="card-half">
                            <Showcase year={year} />
                            <div className="maker">
                                <h2>Make your {year} recap card</h2>
                                <StartForm />
                            </div>
                        </div>
                    </div>
                </section>
                <Gallery year={year} />
                <ReplaySection />
                <section className="section wrap split match">
                    <CardImage src={sampleUrl('battle-landing', year)} alt="Battle card: shadcn against Lee Robinson over six rounds" />
                    <div>
                        <span className="eyebrow">Battle mode</span>
                        <h2>
                            Two developers.
                            <br />
                            Six rounds.
                        </h2>
                        <p>Compare your best streaks, biggest days and more. Share a head-to-head card with a friend.</p>
                        <Link className="action" href="/battle">
                            Start a battle <ArrowRight />
                        </Link>
                    </div>
                </section>
                <section id="hall-of-fame" className="section wrap">
                    <h2 data-reveal>Developer Hall of Fame</h2>
                    <div className="legends">
                        {LEGENDS.map((l) => (
                            <Link key={l.user} href={'/u/github/' + l.user} data-reveal>
                                <CardImage src={sampleUrl(l.sample, year)} alt={`${l.name}'s ${year} Classic card`} />
                                <div>
                                    <h3>
                                        {l.name} <ArrowUpRight />
                                    </h3>
                                    <small>{l.note}</small>
                                </div>
                            </Link>
                        ))}
                    </div>
                </section>
                <section className="section wrap split" id="pricing">
                    <div>
                        <span className="eyebrow">{ON_OFFER ? 'Launch offer' : 'One-time purchase'}</span>
                        <h2>
                            Preview free.
                            <br />
                            Keep it for{' '}
                            {ON_OFFER ? (
                                <>
                                    <s className="was">
                                        <span className="sr-only">regular price </span>
                                        {LIST_LABEL}
                                    </s>{' '}
                                </>
                            ) : null}
                            <em>{PRICE_LABEL}.</em>
                        </h2>
                        <p>One design, one format. No subscription.</p>
                        <Link className="action" href="/create">
                            Create card <ArrowRight />
                        </Link>
                    </div>
                    <div>
                        {[
                            'Full resolution, watermark-free PNG',
                            '1080 × 1350 feed or 1080 × 1920 story',
                            'Your own photo, quote and profile QR code',
                            'Re-download from your account',
                            'UPI, cards and net banking via Razorpay',
                        ].map((f) => (
                            <div className="step" key={f}>
                                <Check color="var(--color-volt)" weight="bold" />
                                {f}
                            </div>
                        ))}
                    </div>
                </section>
                <section className="section wrap split">
                    <h2>Questions</h2>
                    <div>
                        {FAQ.map((f) => (
                            <details key={f.q}>
                                <summary>{f.q}</summary>
                                <p>{f.a}</p>
                            </details>
                        ))}
                    </div>
                </section>
                <section className="section wrap text-center">
                    <h2>Your year. Your card.</h2>
                    <Link className="action" href="/create">
                        Create card <ArrowRight />
                    </Link>
                </section>
            </main>
            <SiteFooter />
        </>
    );
}
