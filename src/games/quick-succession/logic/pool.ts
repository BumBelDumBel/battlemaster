import { z } from 'zod';
import type { Game, RapidQuestion, RapidRound } from './schema.ts';

/** The shared list of questions. Every round continues where the last one has stopped. */

const moduleStateSchema = z.object({ poolPosition: z.int().min(0) });
export type ModuleState = z.infer<typeof moduleStateSchema>;

/** How many questions of the shared list were used by earlier rounds. */
export function poolPositionOf(moduleState: unknown): number {
    const known = moduleStateSchema.safeParse(moduleState);
    return known.success ? known.data.poolPosition : 0;
}

export const poolOf = ({ pool }: Pick<Game, 'pool'>): readonly RapidQuestion[] => pool?.rapidQuestions ?? [];

interface Start {
    /** The first question of the shared list that is still unused. */
    poolStart: number;
    /** How many questions were left out before the start. */
    skipped: number;
}

/**
 * All questions that the round can have: first its own ones, then those of the shared list. Skipped ones are included, but
 * do not count for the limit of the round.
 */
export function questionsOf(
    game: Pick<Game, 'pool'>,
    { questions, end }: RapidRound,
    { poolStart, skipped }: Start,
): readonly RapidQuestion[] {
    if (end.type === 'round') return questions;
    const rest = poolOf(game).slice(poolStart);
    const skippedOfPool = Math.max(0, skipped - questions.length);
    return [...questions, ...(end.max === undefined ? rest : rest.slice(0, end.max + skippedOfPool))];
}

/** Whether something is left for the round. Otherwise, it is skipped. */
export function canPlayRound(game: Game, roundIndex: number, moduleState: unknown): boolean {
    const round = game.rounds[roundIndex];
    if (round?.kind !== 'rapid') return true;
    return questionsOf(game, round, { poolStart: poolPositionOf(moduleState), skipped: 0 }).length > 0;
}

/** With fewer questions for a round, it can easily happen that nothing is left. */
export const RECOMMENDED_PER_ROUND = 10;

export interface PoolReach {
    questions: number;
    /** All regular rounds that use the list without a limit, or with one if there are no others. */
    rounds: number;
    /** About how many questions each of them gets. */
    each: number;
    isShort: boolean;
}

/** How far the shared list will reach. Null if no round uses it. */
export function poolReach(game: Game): PoolReach | null {
    const ends = game.rounds
        .slice(0, game.rounds.length - game.tiebreakerCount)
        .flatMap((round) => (round.kind === 'rapid' && round.end.type === 'pool' ? [round.end] : []));
    if (ends.length === 0) return null;
    const questions = poolOf(game).length;
    const reserved = ends.reduce((sum, { max = 0 }) => sum + max, 0);
    const unlimited = ends.filter(({ max }) => max === undefined).length;
    if (unlimited === 0) {
        // No round can use more than its limit.
        const each = Math.floor(Math.min(questions, reserved) / ends.length);
        return { questions, rounds: ends.length, each, isShort: questions < reserved };
    }
    const each = Math.floor(Math.max(0, questions - reserved) / unlimited);
    return { questions, rounds: unlimited, each, isShort: each < RECOMMENDED_PER_ROUND };
}
