import { useDraft } from '@/presentation/state/useDraft.ts';
import { isSameAnswer, type GivenAnswer } from '../logic/round.ts';

export function useAnswerDraft(
    draft: GivenAnswer | null,
    known: GivenAnswer | null,
    onDraft: (draft: GivenAnswer | null) => void,
): void {
    useDraft(draft, known, onDraft, isSameAnswer);
}
