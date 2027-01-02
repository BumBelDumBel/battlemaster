import type { HostBubbleProps, PlayerBubbleProps } from '@/presentation/gameModules/gameUi.ts';
import { AnswerBubble } from '@/presentation/widgets/AnswerBubble.tsx';
import type { HostAction } from '../logic/actions.ts';
import type { RapidResult } from '../logic/rapid.ts';
import type { PlayerView, RoundState } from '../logic/round.ts';
import type { HigherLowerResult, HigherLowerState } from '../logic/higherLower.ts';
import type { Game, Round } from '../logic/schema.ts';
import { isRightChoice, useChoiceLabel } from './choices.ts';
import { useGameTexts } from './texts.ts';

/** Others only see that someone has answered, until the solution is revealed. */
export function PlayerBubble({
    game,
    roundIndex,
    player: { id },
    view,
}: PlayerBubbleProps<Game, PlayerView>) {
    if (view.kind === 'liar') return null;
    if (view.kind === 'rapid' && view.result) return <RapidResultBubble id={id} result={view.result} />;
    if (view.kind === 'higherLower' && view.result) {
        return <ChoiceResultBubble id={id} result={view.result} round={game.rounds[roundIndex]} />;
    }
    return <AnswerBubble state={view.answered.includes(id) ? 'blank' : 'empty'} />;
}

export function HostBubble({
    game,
    roundIndex,
    player: { id },
    state,
}: HostBubbleProps<Game, RoundState, HostAction>) {
    const t = useGameTexts();
    if (state.kind === 'liar') return null;
    if (state.kind === 'higherLower') {
        const round = game.rounds[roundIndex];
        const result = state.step === 'revealed' ? state.results.at(-1) : undefined;
        if (result) return <ChoiceResultBubble id={id} result={result} round={round} />;
        return <OpenChoiceBubble state={state} id={id} round={round} />;
    }
    const result = state.step === 'reveal' ? state.results.at(-1) : undefined;
    if (result) return <RapidResultBubble id={id} result={result} />;
    const answer = state.step === 'item' ? state.answers[id] : undefined;
    return answer === undefined ? (
        <AnswerBubble state="empty" />
    ) : (
        <AnswerBubble state="hidden" text={answer ? t('rapid.true') : t('rapid.false')} />
    );
}

interface ChoiceBubbleProps {
    id: string;
    round: Round | undefined;
}

/** Only the host can read it. */
function OpenChoiceBubble({ id, round, state }: ChoiceBubbleProps & { state: HigherLowerState }) {
    const answer = state.step === 'choosing' ? state.answers[id] : undefined;
    const choice = state.step === 'choosing' ? (answer ?? state.drafts[id]) : undefined;
    const labelOf = useChoiceLabel(round);
    if (choice === undefined) return <AnswerBubble state="empty" />;
    return <AnswerBubble state={answer === undefined ? 'draft' : 'hidden'} text={labelOf(choice)} />;
}

function ChoiceResultBubble({ id, round, result }: ChoiceBubbleProps & { result: HigherLowerResult }) {
    const labelOf = useChoiceLabel(round);
    const choice = result.answers[id];
    if (choice === undefined) return <AnswerBubble state="empty" />;
    const isRight = isRightChoice(choice, result.solution);
    return <AnswerBubble state="shown" text={labelOf(choice)} isCorrect={isRight} isWrong={!isRight} />;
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
