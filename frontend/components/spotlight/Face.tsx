'use client';
import Image from 'next/image';
import { useState, type CSSProperties } from 'react';
import { PlatformLogo } from '@/components/brand/PlatformLogo';
import type { Leader } from '@/lib/spotlight/types';

// A profile photo with a small GitHub or LeetCode badge; the first letter of the handle if the photo will not load.
// Photos come from /api/spotlight?view=photo, already resized, so Next does not need to optimise them.
export function Face({ who, size = 32 }: { who: Leader; size?: number }) {
    const [broken, setBroken] = useState(false);
    return (
        <span className="dp" style={size === 32 ? undefined : ({ '--dp': size + 'px' } as CSSProperties)}>
            {who.avatar && !broken ? (
                <Image src={who.avatar} alt="" width={size} height={size} unoptimized onError={() => setBroken(true)} />
            ) : (
                <span className="initial">{who.handle.slice(0, 1).toUpperCase()}</span>
            )}
            <span className={'badge ' + who.platform}>
                <PlatformLogo platform={who.platform} size={size > 40 ? 12 : 10} />
            </span>
        </span>
    );
}
