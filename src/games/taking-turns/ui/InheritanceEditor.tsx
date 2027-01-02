import type { InheritanceEditorProps } from '@/presentation/gameModules/gameUi.ts';
import { useTexts } from '@/presentation/i18n/texts.ts';
import { Card, FieldRow } from '@/presentation/widgets/Card.tsx';
import { PointsField } from '@/presentation/widgets/PointsFields.tsx';
import { SecondsChoice } from '@/presentation/widgets/SecondsChoice.tsx';
import { NothingLeftField, StrikeCountField } from '@/presentation/widgets/StrikeFields.tsx';
import type { Game } from '../logic/schema.ts';
import { inheritedSettings, TURN_SECONDS, type Settings } from '../logic/settings.ts';
import styles from './Editor.module.css';
import { useGameTexts } from './texts.ts';

/** For all rounds without own values. */
export function InheritanceEditor({ game, onChange }: InheritanceEditorProps<Game>) {
    const t = useGameTexts();
    const appText = useTexts();
    const { strikes, points, nothingLeft, timerSeconds } = inheritedSettings(game);
    const change = (changes: Partial<Settings>) =>
        onChange({ ...game, inheritance: { ...game.inheritance, ...changes } });
    return (
        <div className={styles.editor}>
            <Card icon="close" title={appText('strikes.title')}>
                <StrikeCountField
                    value={strikes}
                    isMixed={false}
                    onChange={(changed) => change({ strikes: changed })}
                />
            </Card>
            <Card icon="star" title={t('editor.points')}>
                <FieldRow>
                    <PointsField
                        label={t('editor.pointsForWinning')}
                        value={points}
                        isMixed={false}
                        onChange={(changed) => change({ points: changed })}
                    />
                </FieldRow>
                <NothingLeftField
                    value={nothingLeft}
                    isMixed={false}
                    hasOneStrike={strikes === 1}
                    onChange={(changed) => change({ nothingLeft: changed })}
                />
            </Card>
            <Card icon="clock" title={t('editor.timer')} hint={t('editor.timerHint')}>
                <SecondsChoice
                    label={t('editor.timerPreselected')}
                    lengths={TURN_SECONDS}
                    value={timerSeconds}
                    onChange={(seconds) => {
                        const length = TURN_SECONDS.find((option) => option === seconds);
                        if (length) change({ timerSeconds: length });
                    }}
                />
            </Card>
        </div>
    );
}
