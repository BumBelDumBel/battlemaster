import { useState } from 'react';
import type { GivenAnswer } from '../logic/round.ts';
import { startOrderOf } from '../logic/order.ts';
import type { OrderType, Round } from '../logic/schema.ts';
import { Form } from './AnswerForm.tsx';
import { OrderBoard } from './OrderBoard.tsx';
import { OrderTable } from './OrderTable.tsx';
import { PlayerStage, type PlayerProps } from './PlayerStage.tsx';
import { PointWinners } from '@/presentation/widgets/PointWinners.tsx';
import styles from './Round.module.css';
import { useGameTexts } from './texts.ts';
import { useAnswerDraft } from './useAnswerDraft.ts';

interface PlayerOrderRoundProps extends PlayerProps {
    round: Round;
    answerType: OrderType;
}

const orderOf = (answer: GivenAnswer | null) => (answer && 'order' in answer ? answer.order : null);

/** The items are dragged above, and the order is logged in below them. */
export function PlayerOrderRound(props: PlayerOrderRoundProps) {
    const { answerType, view, players, assets, act } = props;
    const t = useGameTexts();
    const [order, setOrder] = useState<readonly number[]>(
        () => orderOf(view.ownAnswer ?? view.ownDraft) ?? startOrderOf(answerType),
    );
    const canMove = view.step === 'answering' && !view.ownAnswer;
    const isOpen = view.step === 'answering';

    const status = () => {
        if (view.points) return <PointWinners points={view.points} players={players} />;
        return (
            <div className={`${styles.ownAnswer} bm-own-answer`}>
                <p>{t(isOpen ? 'order.loggedIn' : 'play.judging')}</p>
                {isOpen && <p className={styles.hint}>{t('play.waitForOthers')}</p>}
            </div>
        );
    };

    return (
        <PlayerStage
            {...props}
            board={
                isOpen ? (
                    <OrderBoard
                        answerType={answerType}
                        order={canMove ? order : (orderOf(view.ownAnswer) ?? order)}
                        assets={assets}
                        onChange={canMove ? setOrder : undefined}
                    />
                ) : (
                    <OrderTable
                        answerType={answerType}
                        orders={view.shown}
                        revealed={view.revealed}
                        isSolved={view.solution !== null}
                        players={players}
                        assets={assets}
                    />
                )
            }
            panel={
                canMove ? (
                    <OrderForm
                        order={order}
                        draft={view.ownDraft}
                        onDraft={(answer) => act({ type: 'draft', answer })}
                        onLogIn={(answer) => act({ type: 'answer', answer })}
                    />
                ) : (
                    <div role="status">{status()}</div>
                )
            }
        />
    );
}

interface OrderFormProps {
    order: readonly number[];
    draft: GivenAnswer | null;
    onDraft(answer: GivenAnswer | null): void;
    onLogIn(answer: GivenAnswer): void;
}

/** Only exists as long as the order can be changed, so that nothing is sent afterwards. */
function OrderForm({ order, draft, onDraft, onLogIn }: OrderFormProps) {
    const t = useGameTexts();
    const answer = { order: [...order] };
    useAnswerDraft(answer, draft, onDraft);
    return (
        <Form answer={answer} onLogIn={onLogIn}>
            <p className={styles.hint}>{t('order.hint')}</p>
        </Form>
    );
}
