import { Button } from '@/presentation/widgets/Button.tsx';
import type { HostAction, RoundState } from '../logic/round.ts';
import type { OrderType } from '../logic/schema.ts';
import styles from './Round.module.css';
import { useGameTexts } from './texts.ts';

interface OrderControlsProps {
    answerType: OrderType;
    state: RoundState;
    act(action: HostAction): void;
}

/** First the players are revealed, and then the places. */
export function OrderControls({ answerType, state, act }: OrderControlsProps) {
    const t = useGameTexts();
    const { shown, answers, revealed } = state;
    if (shown.length < Object.keys(answers).length) {
        return (
            <>
                <p className={styles.hint}>{t('order.revealPlayersHint')}</p>
                <Button look="primary" size="large" onClick={() => act({ type: 'showAnswers' })}>
                    {t('order.revealPlayers')}
                </Button>
            </>
        );
    }
    const next = answerType.items.findIndex((_, place) => !revealed.includes(place));
    return (
        <>
            <p className={styles.hint}>{t('order.revealPlacesHint')}</p>
            <Button look="primary" size="large" onClick={() => act({ type: 'reveal', index: next })}>
                {t('order.revealPlace', { place: next + 1 })}
            </Button>
            <Button onClick={() => act({ type: 'showSolution' })}>{t('order.revealAll')}</Button>
        </>
    );
}
