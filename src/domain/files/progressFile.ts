import { z } from 'zod';
import { joinCodeSchema } from '../battle/joinCode.ts';
import { logEntrySchema } from '../battle/logEntry.ts';
import { checkStructure, FileFormatError, parseJson, readFormatVersion } from './fileFormat.ts';

export const PROGRESS_FORMAT_VERSION = 3;

const points = z.int().min(0);
const pointsByPlayer = z.record(z.string(), z.int());

/** All player ids in here are the secret ones, by which the host recognizes returning players. */
export const progressSchema = z.object({
    formatVersion: z.literal(PROGRESS_FORMAT_VERSION),
    battleId: z.string(),
    battleName: z.string(),
    fingerprint: z.string(),
    joinCode: joinCodeSchema,
    savedAt: z.string(),
    phase: z.enum(['inGame', 'gameResults', 'finished']),
    players: z.array(z.object({ id: z.string(), name: z.string(), battlePoints: points })).min(1),
    finishedGames: z.array(
        z.object({
            /** Only if it is not the same as the position in this list, i.e. for some tiebreaker games. */
            index: z.int().min(0).optional(),
            winners: z.array(z.string()),
            battlePoints: points,
            roundPoints: pointsByPlayer,
        }),
    ),
    currentGame: z
        .object({
            index: z.int().min(0),
            /** The round that is played next. */
            roundIndex: z.int().min(0),
            /**
             * The round before `roundIndex` is finished, but the host has not moved on from it. The
             * win condition still has to be checked when the battle is resumed.
             */
            moveOnPending: z.boolean().optional(),
            roundPoints: pointsByPlayer,
            moduleState: z.unknown(),
            /** Rounds before `roundIndex` that were skipped, as nothing was left for them. */
            skippedRounds: z.array(z.int().min(0)).optional(),
        })
        .optional(),
    /** What has happened so far, the latest at the end. */
    log: z.array(logEntrySchema),
});

export type Progress = z.infer<typeof progressSchema>;

export function readProgress(text: string, file: string): Progress {
    const raw = parseJson(text, file);
    const version = readFormatVersion(raw, file, PROGRESS_FORMAT_VERSION);
    if (version < PROGRESS_FORMAT_VERSION) throw new FileFormatError('olderVersion', file);
    return checkStructure(progressSchema, raw, file);
}

/** Makes sure that a battle can be resumed with the given .battle file. */
export function checkProgressFits(
    progress: Progress,
    battle: { id: string; fingerprint: string; roundCounts: readonly number[]; tiebreakerCount: number },
    file: string,
): void {
    if (progress.battleId !== battle.id) throw new FileFormatError('wrongBattle', file);
    if (progress.fingerprint !== battle.fingerprint) throw new FileFormatError('battleChanged', file);
    if (progress.phase === 'finished') throw new FileFormatError('alreadyFinished', file);

    const { currentGame, finishedGames } = progress;
    const gameCount = battle.roundCounts.length;
    // Games are played one after another. Only a tiebreaker game can be reached earlier.
    const isPossible = (index: number, position: number) =>
        index === position || (index > position && index >= gameCount - battle.tiebreakerCount);
    const areFinishedPossible = finishedGames.every(({ index = -1 }, position) =>
        index < 0
            ? position < gameCount
            : index < gameCount &&
              isPossible(index, position) &&
              (index === position || position === finishedGames.length - 1),
    );
    if (!areFinishedPossible) throw new FileFormatError('invalidField', file, 'finishedGames');
    if (progress.phase === 'gameResults') {
        if (finishedGames.length === 0) {
            throw new FileFormatError('invalidField', file, 'finishedGames');
        }
        return;
    }
    if (!currentGame || !isPossible(currentGame.index, finishedGames.length)) {
        throw new FileFormatError('invalidField', file, 'currentGame.index');
    }
    // After the last round, the index points behind the end of the list.
    const roundCount = (battle.roundCounts[currentGame.index] ?? 0) + (currentGame.moveOnPending ? 1 : 0);
    if (currentGame.roundIndex >= roundCount || (currentGame.moveOnPending && currentGame.roundIndex === 0)) {
        throw new FileFormatError('invalidField', file, 'currentGame.roundIndex');
    }
}
