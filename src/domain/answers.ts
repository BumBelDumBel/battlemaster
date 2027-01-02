/** What players have typed or chosen, until everyone has logged in. */

type ByPlayer<Value> = Readonly<Record<string, Value>>;

export interface Answering<Answer> {
    /** Not logged in yet, so they can still change. */
    drafts: ByPlayer<Answer>;
    answers: ByPlayer<Answer>;
}

export function withoutPlayers<Value>(
    record: ByPlayer<Value>,
    playerIds: readonly string[],
): Record<string, Value> {
    return Object.fromEntries(Object.entries(record).filter(([id]) => !playerIds.includes(id)));
}

/** @param draft Null if there is nothing (valid) anymore. */
export function saveDraft<State extends Answering<unknown>>(
    state: State,
    playerId: string,
    draft: State['drafts'][string] | null,
): State {
    const others = withoutPlayers(state.drafts, [playerId]);
    return { ...state, drafts: draft === null ? others : { ...others, [playerId]: draft } };
}

/** The answer cannot be changed anymore, unless the host frees it. */
export function logIn<State extends Answering<unknown>>(
    state: State,
    playerId: string,
    answer: State['answers'][string],
): State {
    return {
        ...state,
        drafts: withoutPlayers(state.drafts, [playerId]),
        answers: { ...state.answers, [playerId]: answer },
    };
}

/** Logged in answers become drafts again. Returns the same state if there are none. */
export function freeAnswers<State extends Answering<unknown>>(
    state: State,
    playerIds: readonly string[],
): State {
    const freed = Object.entries(state.answers).filter(([id]) => playerIds.includes(id));
    if (freed.length === 0) return state;
    return {
        ...state,
        drafts: { ...state.drafts, ...Object.fromEntries(freed) },
        answers: withoutPlayers(state.answers, playerIds),
    };
}
