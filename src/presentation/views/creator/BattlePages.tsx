import type { EditorState } from '@/application/editing/BattleEditor.ts';
import { regularRoundCount } from '@/application/battle/loadBattle.ts';
import type { Problem } from '@/application/battle/findProblems.ts';
import { formatNumber } from '@/domain/numbers/numberFormat.ts';
import { useGameText, useTexts } from '../../i18n/texts.ts';
import { Button } from '../../widgets/Button.tsx';
import { Icon } from '../../widgets/Icon.tsx';
import { ProblemArea } from '../../widgets/ProblemArea.tsx';
import { useProblemPlace, useProblemText } from '../ProblemList.tsx';
import styles from './Creator.module.css';

interface OverviewProps {
    state: EditorState;
    nameOfGame(index: number): string;
    onOpen(gameKey: string): void;
}

/** All games of the battle. */
export function Overview({ state, nameOfGame, onOpen }: OverviewProps) {
    const t = useTexts();
    const gameText = useGameText();
    const { games, battle } = state.draft;
    const isTiebreaker = (index: number) => index >= games.length - battle.tiebreakerCount;
    return (
        <>
            <header className={styles.header}>
                <h2>{t('creator.overview')}</h2>
            </header>
            {games.length === 0 ? (
                <ProblemArea name="games">
                    <p className={styles.hint}>{t('creator.overviewEmpty')}</p>
                </ProblemArea>
            ) : (
                <table className={styles.table}>
                    <thead>
                        <tr>
                            <th scope="col">{t('creator.number')}</th>
                            <th scope="col">{t('creator.name')}</th>
                            <th scope="col">{t('creator.gameType')}</th>
                            <th scope="col">{t('creator.rounds')}</th>
                            <td />
                        </tr>
                    </thead>
                    <tbody>
                        {games.map((entry, index) => {
                            const { key, logic, game } = entry;
                            return (
                                <tr key={key}>
                                    <td>
                                        {isTiebreaker(index)
                                            ? t('creator.tiebreakerGameShort')
                                            : formatNumber(index + 1)}
                                    </td>
                                    <td>{game.name.trim() || t('creator.unnamed')}</td>
                                    <td>{gameText(logic.type, 'name')}</td>
                                    <td>
                                        {formatNumber(regularRoundCount(entry))}
                                        {game.tiebreakerCount > 0 &&
                                            ` + ${t('creator.tiebreakerCount', { count: game.tiebreakerCount })}`}
                                    </td>
                                    <td>
                                        <Button
                                            aria-label={t('creator.openGame', { name: nameOfGame(index) })}
                                            onClick={() => onOpen(key)}
                                        >
                                            {t('creator.open')}
                                        </Button>
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            )}
        </>
    );
}

interface ErrorsProps {
    problems: readonly Problem[];
    onOpen(problem: Problem): void;
}

/** Everything in the battle that is unfinished or questionable. */
export function Errors({ problems, onOpen }: ErrorsProps) {
    const t = useTexts();
    const problemText = useProblemText();
    const problemPlace = useProblemPlace();
    const sorted = (['error', 'warning'] as const).flatMap((wanted) =>
        problems.filter(({ severity }) => severity === wanted),
    );
    return (
        <>
            <header className={styles.header}>
                <h2>{t('creator.errors')}</h2>
            </header>
            {sorted.length === 0 ? (
                <p className={styles.hint}>{t('creator.errorsNone')}</p>
            ) : (
                <>
                    <p className={styles.hint}>{t('creator.errorsHint')}</p>
                    <table className={styles.table}>
                        <thead>
                            <tr>
                                <th scope="col">{t('creator.severity')}</th>
                                <th scope="col">{t('creator.place')}</th>
                                <th scope="col">{t('creator.message')}</th>
                                <td />
                            </tr>
                        </thead>
                        <tbody>
                            {sorted.map((problem, index) => {
                                const place = problemPlace(problem) ?? t('creator.general');
                                const text = problemText(problem);
                                return (
                                    <tr key={index}>
                                        <td>
                                            <span
                                                className={styles.severity}
                                                data-severity={problem.severity}
                                            >
                                                <Icon name="warning" />
                                                {t(`creator.severities.${problem.severity}`)}
                                            </span>
                                        </td>
                                        <td>{place}</td>
                                        <td>{text}</td>
                                        <td>
                                            <Button
                                                aria-label={t('creator.showProblem', { place, text })}
                                                onClick={() => onOpen(problem)}
                                            >
                                                {t('creator.show')}
                                            </Button>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </>
            )}
        </>
    );
}
