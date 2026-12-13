'use client';
import Link from 'next/link';
import { useEffect, useRef, type CSSProperties } from 'react';
import { ArrowUpRight, EnvelopeSimple, IdentificationCard, X } from '@phosphor-icons/react';
import { PlatformLogo, platformName } from '@/components/brand/PlatformLogo';
import { Face } from '@/components/spotlight/Face';
import type { Leader } from '@/lib/spotlight/types';

// Who holds or leads a spot, opened by clicking their name on the board
export type Person = Leader & { rank: number; status: string };

export const profileUrl = (p: Pick<Leader, 'platform' | 'handle'>) =>
    p.platform === 'leetcode'
        ? `https://leetcode.com/u/${encodeURIComponent(p.handle)}/`
        : `https://github.com/${encodeURIComponent(p.handle)}`;

// Gold, silver and bronze for the podium, platinum for the rest
export const rankClass = (rank: number) => 'rank-' + rank + (rank <= 3 ? ' podium-rank' : '');

export function ProfileDialog({ person, onClose }: { person: Person | null; onClose: () => void }) {
    const ref = useRef<HTMLDialogElement>(null);
    useEffect(() => {
        const d = ref.current;
        if (!d) return;
        if (person && !d.open) d.showModal();
        if (!person && d.open) d.close();
    }, [person]);

    return (
        <dialog
            ref={ref}
            className="sheet profile"
            aria-labelledby="profile-name"
            onClose={onClose}
            onClick={(e) => e.target === ref.current && onClose()}
        >
            {person ? (
                <div className={'profile-body ' + rankClass(person.rank)} style={{ '--i': person.rank } as CSSProperties}>
                    <button type="button" className="circle float-right" aria-label="Close" onClick={onClose}>
                        <X />
                    </button>
                    <span className="profile-rank">
                        #{person.rank} <i aria-hidden>·</i> {person.status}
                    </span>
                    <div className="profile-face">
                        <Face key={person.handle} who={person} size={88} />
                    </div>
                    <h2 id="profile-name" className="lux">
                        {person.name || '@' + person.handle}
                    </h2>
                    <p className="profile-handle">
                        @{person.handle} on {platformName(person.platform)}
                    </p>
                    <div className="profile-links">
                        <a className="action" href={profileUrl(person)} target="_blank" rel="noopener noreferrer">
                            <PlatformLogo platform={person.platform} size={18} /> {platformName(person.platform)} profile
                            <ArrowUpRight size={15} aria-hidden />
                            <span className="sr-only"> (opens in a new tab)</span>
                        </a>
                        {person.email ? (
                            <a className="quiet" href={'mailto:' + person.email}>
                                <EnvelopeSimple size={18} aria-hidden /> <span className="mail">{person.email}</span>
                            </a>
                        ) : null}
                        <Link className="quiet" href={'/u/' + person.platform + '/' + encodeURIComponent(person.handle)} onClick={onClose}>
                            <IdentificationCard size={18} aria-hidden /> Recap card
                        </Link>
                    </div>
                    {person.email ? null : <p className="profile-note">This bidder has not shared an email.</p>}
                </div>
            ) : null}
        </dialog>
    );
}
