import type { Game } from '../logic/schema.ts';
import type { en } from '../texts/en.ts';

const ORDER = ['buzzer', 'input', 'estimation'] as const satisfies readonly (keyof typeof en.rules)[];

/** Only explains the answer types that occur in the game. */
export function rules(game: Game): readonly string[] {
    return ORDER.filter((type) => game.rounds.some(({ answerType }) => answerType.type === type));
}
