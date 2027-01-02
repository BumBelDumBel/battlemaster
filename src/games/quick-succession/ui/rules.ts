import { WRONG_EFFECTS } from '@/domain/battle/buzzerPoints.ts';
import { type Game, type RoundOf } from '../logic/schema.ts';
import { resolveSettings } from '../logic/settings.ts';
import type { en } from '../texts/en.ts';

type Rule = keyof typeof en.rules;

/** Only explains what occurs in the game. */
export const rules = (game: Game): readonly Rule[] =>
    game.rounds.length > 0 ? liarRules(game, game.rounds) : [];

function liarRules(game: Game, rounds: readonly RoundOf<'liar'>[]): Rule[] {
    const effects = new Set(
        rounds.map((round) => {
            const { wrongEffect, wrong } = resolveSettings(game, round).points;
            return wrong === 0 ? 'none' : wrongEffect;
        }),
    );
    const effect = effects.size === 1 ? WRONG_EFFECTS.find((option) => effects.has(option)) : undefined;
    // Otherwise, it is different in every round.
    return ['liar', ...(effect ? ([`liar_${effect}`] as const) : [])];
}
