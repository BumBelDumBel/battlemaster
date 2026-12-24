import type { PlayerMark, PlayerMarks } from '@/presentation/gameModules/gameUi.ts';
import type { GivenAnswer, PlayerView, RoundState } from '../logic/round.ts';

interface Marked {
    buzzedBy: string | null;
    wrongBuzzes: readonly string[];
    answered: readonly string[];
    /** Null until the solution is revealed. */
    revealed: { correct: readonly string[]; answers: Readonly<Record<string, GivenAnswer>> } | null;
}

function marksOf({ buzzedBy, wrongBuzzes, answered, revealed }: Marked): PlayerMarks {
    const correct = revealed?.correct;
    // An estimation can be further away than others, but that does not make it wrong.
    const isText = Object.values(revealed?.answers ?? {}).some((answer) => 'text' in answer);
    const all = (ids: readonly string[], mark: PlayerMark) => ids.map((id) => [id, mark] as const);
    // Later entries replace earlier ones.
    return Object.fromEntries([
        ...all(answered, isText ? 'wrong' : 'answered'),
        ...all(wrongBuzzes, 'wrong'),
        ...(buzzedBy === null || correct ? [] : all([buzzedBy], 'buzzed')),
        ...all(correct ?? [], 'correct'),
    ]);
}

export function marksForPlayer(view: PlayerView): PlayerMarks {
    return marksOf(view);
}

export function marksForHost(state: RoundState): PlayerMarks {
    const { buzzedBy, wrongBuzzes, answers, correct, step } = state;
    return marksOf({
        buzzedBy,
        wrongBuzzes,
        answered: Object.keys(answers),
        revealed: step === 'revealed' ? { correct, answers } : null,
    });
}
