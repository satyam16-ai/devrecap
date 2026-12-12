'use client';
import { useState } from 'react';
import Link from 'next/link';
import { Trophy, ArrowClockwise } from '@phosphor-icons/react';
import { battleRounds, battleScore } from '@/lib/cards/rounds';
import type { RecapStats } from '@/lib/stats/types';
export function Match({ people }: { people: RecapStats[] }) {
    const [replay, play] = useState(0);
    const rounds = battleRounds(people[0], people[1], false),
        [a, b] = battleScore(rounds);
    return (
        <div className="score" key={replay}>
            <div className="players">
                <span>@{people[0].username}</span>
                <b>VS</b>
                <span>@{people[1].username}</span>
            </div>
            {rounds.map((r, i) => (
                <div className="round" key={r.label} style={{ animationDelay: i * 0.14 + 's' }}>
                    <span>{r.a.toLocaleString()}</span>
                    {r.label}
                    <span>{r.b.toLocaleString()}</span>
                    <i style={{ width: (r.a + r.b ? (100 * r.a) / (r.a + r.b) : 50) + '%' }} />
                </div>
            ))}
            <div className="result">
                <Trophy size={24} weight="duotone" />
                {a} – {b} · {a === b ? 'Draw' : people[a > b ? 0 : 1].username + ' wins'}
            </div>
            <small>
                One point per round won. Ties score zero.{' '}
                {people[0].platform === 'github'
                    ? 'Stars cover up to 100 owned repositories.'
                    : 'Solved counts are lifetime totals.'}
            </small>
            <div className="between mt-3">
                <button className="tool" onClick={() => play(replay + 1)}>
                    <ArrowClockwise /> Replay
                </button>
                <Link href="/battle">Rematch →</Link>
            </div>
        </div>
    );
}
