import type { HostBubbleProps, PlayerBubbleProps } from '@/presentation/gameModules/gameUi.ts';
import { AnswerBubble } from '@/presentation/widgets/AnswerBubble.tsx';
import type { HostAction } from '../logic/actions.ts';
import type { RapidResult } from '../logic/rapid.ts';
import type { PlayerView, RoundState } from '../logic/round.ts';
import type { Game } from '../logic/schema.ts';
import { useGameTexts } from './texts.ts';

/** Others only see that someone has answered, until the solution is revealed. */
export function PlayerBubble({ player: { id }, view }: PlayerBubbleProps<Game, PlayerView>) {
    if (view.kind !== 'rapid') return null;
    if (view.result) return <RapidResultBubble id={id} result={view.result} />;
    return <AnswerBubble state={view.answered.includes(id) ? 'blank' : 'empty'} />;
}

export function HostBubble({ player: { id }, state }: HostBubbleProps<Game, RoundState, HostAction>) {
    const t = useGameTexts();
    if (state.kind !== 'rapid') return null;
    const result = state.step === 'reveal' ? state.results.at(-1) : undefined;
    if (result) return <RapidResultBubble id={id} result={result} />;
    const answer = state.step === 'item' ? state.answers[id] : undefined;
    return answer === undefined ? (
        <AnswerBubble state="empty" />
    ) : (
        <AnswerBubble state="hidden" text={answer ? t('rapid.true') : t('rapid.false')} />
    );
}

function RapidResultBubble({ id, result: { answers, solution } }: { id: string; result: RapidResult }) {
    const t = useGameTexts();
    const answer = answers[id];
    if (answer === undefined) return <AnswerBubble state="empty" />;
    return (
        <AnswerBubble
            state="shown"
            text={answer ? t('rapid.true') : t('rapid.false')}
            isCorrect={answer === solution}
            isWrong={answer !== solution}
        />
    );
}
