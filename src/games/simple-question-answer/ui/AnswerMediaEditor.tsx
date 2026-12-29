import type { MediaImporter } from '@/presentation/gameModules/gameUi.ts';
import { Switch } from '@/presentation/widgets/Choices.tsx';
import { ProblemArea } from '@/presentation/widgets/ProblemArea.tsx';
import type { AnswerMedia } from '../logic/schema.ts';
import styles from './Editor.module.css';
import { MediaList } from './MediaList.tsx';
import { useGameTexts } from './texts.ts';

interface AnswerMediaEditorProps {
    /** More than one if several rounds are edited together. */
    lists: readonly (readonly AnswerMedia[])[];
    onChange(change: (parts: readonly AnswerMedia[]) => AnswerMedia[]): void;
    media: MediaImporter;
}

/** Media files that are shown together with the solution. */
export function AnswerMediaEditor({ lists, onChange, media }: AnswerMediaEditorProps) {
    const t = useGameTexts();
    return (
        <MediaList<AnswerMedia>
            label={t('editor.answerMedia')}
            addLabel={t('editor.addAnswerMedia')}
            removeLabel={t('editor.removeAnswerMedia')}
            lists={lists}
            onChange={onChange}
            media={media}
            toPart={({ kind, path }) => ({ type: kind, value: path })}
            settings={(part, change) =>
                part.type !== 'image' && (
                    <Switch
                        label={t('editor.startsWithSolution')}
                        hint={t('editor.startsWithSolutionHint')}
                        checked={part.autoStart ?? false}
                        onChange={(autoStart) => change({ ...part, autoStart })}
                    />
                )
            }
        >
            {(list) => (
                <ProblemArea name="answerMedia" className={styles.answerMedia}>
                    <p className={styles.answerMediaTitle}>{t('editor.answerMedia')}</p>
                    {list}
                </ProblemArea>
            )}
        </MediaList>
    );
}
