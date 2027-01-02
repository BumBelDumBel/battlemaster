import { DEFAULT_ANSWER_TYPES } from '../logic/editing.ts';
import type { AnswerType, Game } from '../logic/schema.ts';
import { resolveSettings } from '../logic/settings.ts';
import type { en } from '../texts/en.ts';

type Rule = keyof typeof en.rules;

function ruleFor(game: Game, answerType: AnswerType): Rule {
    const resolved = resolveSettings(game, answerType);
    if (
        resolved.type === 'estimation' ||
        resolved.type === 'color' ||
        resolved.type === 'map' ||
        resolved.type === 'imagePin'
    ) {
        return resolved.points.strategy === 'ranked' ? `${resolved.type}Ranked` : resolved.type;
    }
    if (resolved.type === 'order') {
        const { strategy } = resolved.points;
        return strategy === 'all' ? 'order' : strategy === 'most' ? 'orderMost' : 'orderEach';
    }
    if (resolved.type === 'nameMany') {
        const { strategy } = resolved.points;
        switch (strategy) {
            case 'most':
                return 'nameMany';
            case 'ranked':
                return 'nameManyRanked';
            case 'each':
                return 'nameManyEach';
            case 'risky':
                return 'nameManyRisky';
            case 'full':
                return 'nameManyFull';
        }
    }
    if (resolved.type === 'field') {
        const { strategy } = resolved.points;
        return strategy === 'most' ? 'field' : strategy === 'ranked' ? 'fieldRanked' : 'fieldEach';
    }
    return resolved.type;
}

/** Only explains the answer types that occur in the game. */
export function rules(game: Game): readonly Rule[] {
    const order = Object.keys(DEFAULT_ANSWER_TYPES);
    const types = game.rounds
        .map(({ answerType }) => answerType)
        .sort((a, b) => order.indexOf(a.type) - order.indexOf(b.type));
    // On such a map, a pin that looks closer is not always closer.
    const hasFlatMap = types.some((answerType) => answerType.type === 'map' && answerType.shape === 'flat');
    return [
        ...new Set(types.map((answerType) => ruleFor(game, answerType))),
        ...(hasFlatMap ? ['flatMap' as const] : []),
    ];
}
