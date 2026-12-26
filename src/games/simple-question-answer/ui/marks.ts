import type { PlayerMark, PlayerMarks } from '@/presentation/gameModules/gameUi.ts';
import type { PlayerView, RoundState } from '../logic/round.ts';

interface Marked {
    step: RoundState['step'];
    buzzedBy: string | null;
    wrongBuzzes: readonly string[];
    banned: readonly string[];
    /** Null as long as nothing is decided. */
    correct: readonly string[] | null;
}

function marksOf({ step, buzzedBy, wrongBuzzes, banned, correct }: Marked): PlayerMarks {
    const all = (ids: readonly string[], mark: PlayerMark) => ids.map((id) => [id, mark] as const);
    // Later entries replace earlier ones.
    return Object.fromEntries([
        ...(step === 'finished' ? [] : all(banned, 'banned')),
        ...all(wrongBuzzes, 'wrong'),
        ...(step === 'buzzed' && buzzedBy !== null ? all([buzzedBy], 'buzzed') : []),
        ...all(correct ?? [], 'correct'),
    ]);
}

export function marksForPlayer(view: PlayerView): PlayerMarks {
    return marksOf(view);
}

/** The suggestion of the app is only shown as soon as the host has confirmed it. */
export function marksForHost(state: RoundState): PlayerMarks {
    return marksOf({ ...state, correct: state.step === 'finished' ? state.correct : null });
}
