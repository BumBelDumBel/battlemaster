import type { NothingLeft } from '@/domain/strikes.ts';
import { KINDS, type Game } from '../logic/schema.ts';
import { resolveSettings } from '../logic/settings.ts';
import type { en } from '../texts/en.ts';

type Rule = keyof typeof en.rules;

/** Only explains what occurs in the game. */
export function rules(game: Game): readonly Rule[] {
    const settings = game.rounds.map((round) => resolveSettings(game, round));
    const counts = new Set(settings.map(({ strikes }) => strikes));
    const [strikes] = counts;
    if (strikes === undefined) return [];
    const endings = new Set(
        settings.map((round): NothingLeft =>
            // Both are the same with a single strike.
            round.strikes === 1 && round.nothingLeft === 'fewestStrikes' ? 'everyone' : round.nothingLeft,
        ),
    );
    const [nothingLeft] = endings;
    return [
        'turns',
        ...KINDS.filter((kind) => game.rounds.some((round) => round.kind === kind)),
        counts.size === 1 ? `strikes${strikes}` : 'strikesVary',
        // Otherwise, it is different in every round.
        ...(endings.size === 1 && nothingLeft ? [nothingLeft] : []),
    ];
}
