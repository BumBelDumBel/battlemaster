import type { ClipCommand, Clips } from '@/domain/media/clips.ts';
import type { AssetSource } from '@/presentation/gameModules/gameUi.ts';
import { ClipPlayer } from '@/presentation/widgets/ClipPlayer.tsx';
import { MediaArea, QuestionBlock, QuestionImage, QuestionText } from '@/presentation/widgets/Question.tsx';
import type { Round } from '../logic/schema.ts';

interface QuestionProps {
    round: Round;
    clips: Clips;
    assets: AssetSource;
    hostNow(): number;
    isSolved: boolean;
    /** Only for the host. */
    onClipCommand?: (id: string, command: ClipCommand) => void;
}

/** All texts of the question at the top, and all pictures and clips below. */
export function Question({ round, clips, assets, hostNow, isSolved, onClipCommand }: QuestionProps) {
    // The position in the question identifies a clip.
    const parts = round.question.map((part, index) => ({ ...part, id: String(index) }));
    const texts = parts.filter(({ type, value }) => type === 'text' && value.trim());
    const media = parts.filter(({ type }) => type !== 'text');
    // Everyone should see the solution, so enlarged pictures get small again.
    const phase = isSolved ? 'solved' : 'open';
    return (
        <>
            {texts.length > 0 && (
                <QuestionBlock>
                    {texts.map(({ id, value }) => (
                        <QuestionText key={id}>{value}</QuestionText>
                    ))}
                </QuestionBlock>
            )}
            {media.length > 0 && (
                <MediaArea>
                    {media.map(({ id, type, value }) =>
                        type === 'video' || type === 'audio' ? (
                            <ClipPlayer
                                key={id}
                                kind={type}
                                assets={assets}
                                path={value}
                                clip={clips[id]}
                                hostNow={hostNow}
                                phase={phase}
                                onCommand={onClipCommand && ((command) => onClipCommand(id, command))}
                            />
                        ) : (
                            <QuestionImage key={id} assets={assets} path={value} phase={phase} />
                        ),
                    )}
                </MediaArea>
            )}
        </>
    );
}
