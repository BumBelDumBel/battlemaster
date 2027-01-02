import { useState } from 'react';
import { matchName } from '@/domain/texts/search.ts';
import { spellingsOf } from '@/domain/texts/matching.ts';
import { Button } from '@/presentation/widgets/Button.tsx';
import { TextField } from '@/presentation/widgets/Fields.tsx';
import { movesOn, type Move } from '../logic/board.ts';
import { isFinished, type RoundState } from '../logic/round.ts';
import type { ListRound } from '../logic/schema.ts';
import boardStyles from '@/presentation/widgets/Board.module.css';
import styles from './EntrySearch.module.css';
import { useGameTexts } from './texts.ts';

interface EntrySearchProps {
    round: ListRound;
    state: RoundState;
    onAccept(move: Move): void;
    /** After the decision. */
    onShow(item: number): void;
    onStrike(): void;
}

/** The solution. Typing filters it, and a click or Enter puts the entry on the board. */
export function EntrySearch({ round, state, onAccept, onShow, onStrike }: EntrySearchProps) {
    const t = useGameTexts();
    const [text, setText] = useState('');
    const isFiltered = text.trim() !== '';
    const isTurn = state.step === 'turn';
    const isFoundByPlayer = (item: number) => state.solved.some((move) => move.item === item);
    const isOnBoard = (item: number) => movesOn(state).some((move) => move.item === item);

    const shown = round.entries
        .flatMap(({ text: spelling, detail }, item) => {
            const [name = '', ...aliases] = spellingsOf(spelling);
            const match = isFiltered ? matchName({ name, aliases }, text) : { rank: 0 };
            return match ? [{ item, name, aliases, detail, rank: match.rank }] : [];
        })
        .sort((a, b) => a.rank - b.rank);

    const choose = (item: number) => {
        if (isOnBoard(item) || isFinished(state)) return;
        if (isTurn) onAccept({ item, place: item });
        else onShow(item);
        setText('');
    };
    const [best] = shown;

    return (
        <section className={`${styles.search} bm-host-solution`} aria-label={t('search.title')}>
            {!isFinished(state) && (
                <form
                    onSubmit={(event) => {
                        event.preventDefault();
                        // Without a search, nobody knows which entry this would be.
                        if (isFiltered && best) choose(best.item);
                    }}
                >
                    <TextField
                        label={t('search.label')}
                        hidesLabel
                        placeholder={isTurn ? t('search.placeholder') : t('search.showHint')}
                        autoComplete="off"
                        value={text}
                        onChange={setText}
                    />
                </form>
            )}
            {shown.length === 0 && <p className={styles.nothing}>{t('search.nothing')}</p>}
            <ol className={`${styles.list} ${boardStyles.scroller}`}>
                {shown.map(({ item, name, aliases, detail }, index) => {
                    const isNamed = isOnBoard(item);
                    return (
                        <li key={item} className={styles.row}>
                            <button
                                type="button"
                                className={`${styles.entry} bm-solution-entry`}
                                disabled={isNamed || isFinished(state)}
                                data-done={isNamed || undefined}
                                data-best={(isFiltered && index === 0) || undefined}
                                onClick={() => choose(item)}
                            >
                                {round.numbered && <span className={styles.number}>{item + 1}</span>}
                                <span className={styles.names}>
                                    {name}
                                    {aliases.length > 0 && !isNamed && (
                                        <span className={styles.aliases}> ({aliases.join(', ')})</span>
                                    )}
                                </span>
                                <span className={styles.detail}>
                                    {isTurn && isFoundByPlayer(item) ? t('search.named') : detail}
                                </span>
                            </button>
                            {isFiltered && isTurn && isNamed && (
                                <Button
                                    look="wrong"
                                    className={styles.strike}
                                    icon="close"
                                    onClick={() => {
                                        onStrike();
                                        setText('');
                                    }}
                                >
                                    {t('host.strike')}
                                </Button>
                            )}
                        </li>
                    );
                })}
            </ol>
        </section>
    );
}
