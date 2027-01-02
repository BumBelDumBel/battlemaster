import type { MediaImporter } from '@/presentation/gameModules/gameUi.ts';
import { Card } from '@/presentation/widgets/Card.tsx';
import { TextArea } from '@/presentation/widgets/Fields.tsx';
import { createQuestion, mediaOf, textOf } from '../logic/editing.ts';
import type { Game, MediaPart, QuestionPart } from '../logic/schema.ts';
import { common } from '@/presentation/widgets/commonValue.ts';
import { MediaList } from './MediaList.tsx';
import { MediaSettings } from './PlaybackFields.tsx';
import { useGameTexts } from './texts.ts';

interface QuestionEditorProps {
    game: Game;
    /** Whether anyone can buzz in one of the rounds. */
    canBuzz: boolean;
    /** More than one if several rounds are edited together. */
    questions: readonly (readonly QuestionPart[])[];
    /** The change applies to every question. */
    onChange(change: (question: readonly QuestionPart[]) => QuestionPart[]): void;
    media: MediaImporter;
}

/** One text, and any number of media files below. */
export function QuestionEditor({ game, canBuzz, questions, onChange, media }: QuestionEditorProps) {
    const t = useGameTexts();
    const { value: text, isMixed: hasMixedTexts } = common(questions, textOf);
    const changeText = (changed: string) =>
        onChange((question) => createQuestion(changed, mediaOf(question)));

    return (
        <MediaList
            label={t('editor.question')}
            addLabel={t('editor.addMedia')}
            removeLabel={t('editor.remove')}
            lists={questions.map(mediaOf)}
            onChange={(change) =>
                onChange((question) => createQuestion(textOf(question), change(mediaOf(question))))
            }
            media={media}
            toPart={({ kind, path }): MediaPart => ({ type: kind, value: path })}
            settings={(part, change) => (
                <MediaSettings game={game} part={part} canBuzz={canBuzz} assets={media} onChange={change} />
            )}
        >
            {(list) => (
                <Card icon="question" title={t('editor.question')}>
                    <TextArea
                        name="question"
                        label={t('editor.question')}
                        hidesLabel
                        placeholder={t('editor.questionExample')}
                        value={text}
                        isMixed={hasMixedTexts}
                        onChange={changeText}
                        onBlur={() => {
                            // Spaces alone are no text.
                            if (!hasMixedTexts && text !== '' && !text.trim()) changeText('');
                        }}
                    />
                    {list}
                </Card>
            )}
        </MediaList>
    );
}
