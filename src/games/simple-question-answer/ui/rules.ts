import { DEFAULT_ANSWER_TYPES } from '../logic/editing.ts';
import type { AnswerType, Game } from '../logic/schema.ts';
import { resolveSettings } from '../logic/settings.ts';
import type { en } from '../texts/en.ts';

type Rule = keyof typeof en.rules;

function ruleFor(game: Game, answerType: AnswerType): Rule {
    const resolved = resolveSettings(game, answerType);
    if (resolved.type === 'estimation' || resolved.type === 'color') {
        return resolved.points.strategy === 'ranked' ? `${resolved.type}Ranked` : resolved.type;
    }
    return resolved.type;
}

/** Only explains the answer types that occur in the game. */
export function rules(game: Game): readonly Rule[] {
    const order = Object.keys(DEFAULT_ANSWER_TYPES);
    const types = game.rounds
        .map(({ answerType }) => answerType)
        .sort((a, b) => order.indexOf(a.type) - order.indexOf(b.type));
    return [...new Set(types.map((answerType) => ruleFor(game, answerType)))];
}
