import { expect, it } from 'vitest';
import { freeAnswers, logIn, saveDraft, type Answering } from './answers.ts';

it('moves an answer from the drafts to the logged in ones and back', () => {
    const empty: Answering<string> = { drafts: {}, answers: {} };
    const typed = saveDraft(empty, 'a', 'x');
    expect(typed).toEqual({ drafts: { a: 'x' }, answers: {} });
    expect(saveDraft(typed, 'a', null)).toEqual({ drafts: {}, answers: {} });
    const loggedIn = logIn(typed, 'a', 'y');
    expect(loggedIn).toEqual({ drafts: {}, answers: { a: 'y' } });
    expect(freeAnswers(loggedIn, ['a', 'b'])).toEqual({ drafts: { a: 'y' }, answers: {} });
    expect(freeAnswers(loggedIn, ['b'])).toBe(loggedIn);
});
