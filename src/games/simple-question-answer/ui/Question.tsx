import type { ClipCommand, Clips } from '@/domain/media/clips.ts';
import type { AssetSource } from '@/presentation/gameModules/gameUi.ts';
import { ClipPlayer } from '@/presentation/widgets/ClipPlayer.tsx';
import { QuestionBlock, QuestionImage, QuestionText } from '@/presentation/widgets/Question.tsx';
import type { Round } from '../logic/schema.ts';

interface QuestionProps {
    round: Round;
    clips: Clips;
    assets: AssetSource;
    hostNow(): number;
    /** Only for the host. */
    onClipCommand?: (id: string, command: ClipCommand) => void;
}

/** All parts of the question in the order they are defined. */
export function Question({ round, clips, assets, hostNow, onClipCommand }: QuestionProps) {
    return (
        <QuestionBlock>
            {round.question.map((part, index) => {
                const id = String(index);
                switch (part.type) {
                    case 'text':
                        return <QuestionText key={id}>{part.value}</QuestionText>;
                    case 'image':
                        return <QuestionImage key={id} assets={assets} path={part.value} />;
                    default:
                        return (
                            <ClipPlayer
                                key={id}
                                kind={part.type}
                                assets={assets}
                                path={part.value}
                                clip={clips[id]}
                                hostNow={hostNow}
                                onCommand={onClipCommand && ((command) => onClipCommand(id, command))}
                            />
                        );
                }
            })}
        </QuestionBlock>
    );
}
