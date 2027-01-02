import type { PoolEditorProps } from '@/presentation/gameModules/gameUi.ts';
import { Card } from '@/presentation/widgets/Card.tsx';
import { withPool } from '../logic/editing.ts';
import { poolOf, poolReach, type PoolReach } from '../logic/pool.ts';
import { MAX_POOL_QUESTIONS, type Game } from '../logic/schema.ts';
import styles from './Editor.module.css';
import { QuestionsEditor } from './QuestionsEditor.tsx';
import { useGameTexts } from './texts.ts';

/** The shared list of questions for all rounds of "Rapid fire". */
export function PoolEditor({ game, onChange, media }: PoolEditorProps<Game>) {
    const t = useGameTexts();
    const reach = poolReach(game);
    return (
        <div className={styles.editor}>
            <Card icon="bolt" title={t('rapid.poolCard')} hint={t('rapid.poolHint')}>
                {reach ? (
                    <PoolReachText reach={reach} />
                ) : (
                    <p className={styles.reach}>{t('rapid.poolUnused')}</p>
                )}
                <QuestionsEditor
                    name="pool"
                    label={t('rapid.poolCard')}
                    questions={poolOf(game)}
                    max={MAX_POOL_QUESTIONS}
                    media={media}
                    onChange={(change) => onChange((current) => withPool(current, change(poolOf(current))))}
                />
            </Card>
        </div>
    );
}

/** How far the shared list will reach. */
export function PoolReachText({ reach: { questions, rounds, each, isShort } }: { reach: PoolReach }) {
    const t = useGameTexts();
    return (
        <p className={styles.reach} data-short={isShort || undefined}>
            {t('rapid.reach', {
                questions: t('rapid.reachQuestions', { count: questions }),
                rounds: t('rapid.reachRounds', { count: rounds }),
                each,
            })}
        </p>
    );
}
