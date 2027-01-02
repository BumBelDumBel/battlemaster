import { WRONG_EFFECTS } from '@/domain/battle/buzzerPoints.ts';
import { type Game, type RoundOf } from '../logic/schema.ts';
import { resolveSettings, type StrikeSettings } from '../logic/settings.ts';
import type { en } from '../texts/en.ts';

type Rule = keyof typeof en.rules;

/** Only explains what occurs in the game. */
export function rules(game: Game): readonly Rule[] {
    const rapid = game.rounds.filter((round) => round.kind === 'rapid');
    const liar = game.rounds.filter((round) => round.kind === 'liar');
    const higherLower = game.rounds.filter((round) => round.kind === 'higherLower');
    // Kinds can have the same rule for strikes.
    return [
        ...new Set([
            ...(rapid.length > 0 ? rapidRules(game, rapid) : []),
            ...(higherLower.length > 0 ? higherLowerRules(game, higherLower) : []),
            ...(liar.length > 0 ? liarRules(game, liar) : []),
        ]),
    ];
}

/** The option that all rounds have in common, if there is one. */
const commonOption = <T>(options: readonly T[]): T | undefined =>
    new Set(options).size === 1 ? options[0] : undefined;

/** How many mistakes are allowed. */
function strikeRule(settings: readonly StrikeSettings[]): Rule {
    const strikes = commonOption(settings.map((own) => own.strikes));
    return strikes === undefined ? 'strikesVary' : `strikes${strikes}`;
}

function rapidRules(game: Game, rounds: readonly RoundOf<'rapid'>[]): Rule[] {
    const settings = rounds.map((round) => resolveSettings(game, round));
    const answering = commonOption(settings.map((own) => own.answering));
    return ['rapid', ...(answering ? ([`rapid_${answering}`] as const) : []), strikeRule(settings)];
}

function higherLowerRules(game: Game, rounds: readonly RoundOf<'higherLower'>[]): Rule[] {
    return ['higherLower', strikeRule(rounds.map((round) => resolveSettings(game, round)))];
}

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
