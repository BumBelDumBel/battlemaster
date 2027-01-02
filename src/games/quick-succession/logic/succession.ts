import type { Context } from './actions.ts';

/**
 * What all rounds have in common in which one question or item follows the other by itself: the countdown, the time, and
 * the pause. What happens with each of them is up to the kind of round.
 */

/** So that nobody is surprised by the first question or item. */
export const COUNTDOWN_SECONDS = 3;
/** Something that was done in time takes a while to arrive. Also the gap between two questions or items. */
export const GRACE_MS = 500;

export interface Succession {
    step: string;
    /** Of the current question or item, or of the next one if none is shown. */
    position: number;
    /** When the time of the step is over, or null if it has none. Time of the host in milliseconds. */
    until: number | null;
    /** A pause follows after the current question or item. */
    willPause: boolean;
    /** Who was not connected when something happened the last time. */
    absent: readonly string[];
}

export const startSuccession = (context: Context) => ({
    step: 'ready' as const,
    position: 0,
    until: null,
    willPause: false,
    absent: absentIn(context),
});

const absentIn = ({ players }: Context) => players.filter(({ connected }) => !connected).map(({ id }) => id);

/** The steps in which a question or item is on the screen. */
const SHOWING_STEPS: readonly string[] = ['item', 'buzzed', 'revealed', 'rest', 'reveal'];
export const isShowing = ({ step }: Pick<Succession, 'step'>) => SHOWING_STEPS.includes(step);

export const canPause = (state: Succession) => isShowing(state) || state.step === 'countdown';

/** A pause begins after the current question or item, as everyone would get additional time to think otherwise. */
export function setPause<S extends Succession>(state: S, isOn: boolean): S {
    if (state.step === 'countdown') return isOn ? pauseNow(state) : state;
    return isShowing(state) && state.willPause !== isOn ? { ...state, willPause: isOn } : state;
}

export const pauseNow = <S extends Succession>(state: S): S => ({
    ...state,
    step: 'paused',
    until: null,
    willPause: false,
});

/** Every start and every continuation begins with the countdown. */
export const startCountdown = <S extends Succession>(state: S, { now }: Context): S => ({
    ...state,
    step: 'countdown',
    until: now + COUNTDOWN_SECONDS * 1000,
    willPause: false,
});

/** Also pauses if someone has disconnected who still takes part. */
export function withConnections<S extends Succession>(
    state: S,
    context: Context,
    takesPart: (playerId: string) => boolean = () => true,
): S {
    const absent = absentIn(context);
    const isSame = absent.length === state.absent.length && absent.every((id) => state.absent.includes(id));
    if (isSame) return state;
    const hasLost = absent.some((id) => !state.absent.includes(id) && takesPart(id));
    return hasLost ? setPause({ ...state, absent }, true) : { ...state, absent };
}

/** The time for answers ends a bit later than everyone sees. Nobody can do anything in all other steps. */
export const endOfStep = ({ step, until }: Pick<Succession, 'step' | 'until'>): number | null =>
    until !== null && (step === 'item' || step === 'rest') ? until + GRACE_MS : until;

/** Whether the next step has to follow now. */
export function isStepOver(state: Succession, { now }: Context): boolean {
    const end = endOfStep(state);
    return end !== null && now >= end;
}
