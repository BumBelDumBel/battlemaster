import type { ClipCommand, Clips } from '@/domain/media/clips.ts';
import type { AssetSource } from '@/presentation/gameModules/gameUi.ts';
import { AnimatedImage } from '@/presentation/widgets/AnimatedImage.tsx';
import { ClipPlayer } from '@/presentation/widgets/ClipPlayer.tsx';
import { MediaArea, QuestionBlock, QuestionImage, QuestionText } from '@/presentation/widgets/Question.tsx';
import type { Removal } from '@/domain/media/effects.ts';
import { answerMediaId, effectsOf, mediaRules, seedFor } from '../logic/media.ts';
import { hasBuzzer, type Game, type QuestionPart, type Round } from '../logic/schema.ts';
import styles from './QuestionMedia.module.css';

interface QuestionProps {
    game: Game;
    round: Round;
    clips: Clips;
    /** The images and videos that players must not see. */
    covered: readonly string[];
    /** The videos whose effects were removed. */
    removals: Readonly<Record<string, Removal>>;
    assets: AssetSource;
    hostNow(): number;
    isSolved: boolean;
    /** Only for the host. */
    control?: {
        command(id: string, command: ClipCommand): void;
        seek(id: string, position: number): void;
        forward(id: string): void;
        cover(id: string, covered: boolean): void;
    };
}

/**
 * All texts of the question at the top, and all pictures and clips below. With the solution, those of the answer
 * get the most space.
 */
export function Question(props: QuestionProps) {
    const { round, clips, assets, hostNow, isSolved, control } = props;
    // The position in the question identifies a clip.
    const parts = round.question.map((part, index) => ({ ...part, id: String(index) }));
    const texts = parts.filter(({ type, value }) => type === 'text' && value.trim());
    const media = parts.filter(({ type }) => type !== 'text');
    const answerMedia = isSolved ? (round.answerMedia ?? []) : [];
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
            {(media.length > 0 || answerMedia.length > 0) && (
                // Always the same elements, so that nothing that is playing gets interrupted by the solution.
                <div
                    className={styles.media}
                    data-layout={
                        round.answerType.type === 'map' || round.answerType.type === 'imagePin'
                            ? 'column'
                            : answerMedia.length === 0
                              ? undefined
                              : media.length > 0
                                ? 'strip'
                                : 'single'
                    }
                >
                    {answerMedia.length > 0 && (
                        <MediaArea key="answer" of="answer">
                            {answerMedia.map(({ type, value }, index) => {
                                const id = answerMediaId(index);
                                const shared = { assets, path: value, phase };
                                return type === 'image' ? (
                                    <QuestionImage key={id} {...shared} />
                                ) : (
                                    <ClipPlayer
                                        key={id}
                                        {...shared}
                                        kind={type}
                                        clip={clips[id]}
                                        hostNow={hostNow}
                                        onCommand={control && ((command) => control.command(id, command))}
                                        onSeek={control && ((position) => control.seek(id, position))}
                                    />
                                );
                            })}
                        </MediaArea>
                    )}
                    {media.length > 0 && (
                        <MediaArea key="question" of="question">
                            {media.map((part) => (
                                <QuestionMedia key={part.id} {...props} part={part} phase={phase} />
                            ))}
                        </MediaArea>
                    )}
                </div>
            )}
        </>
    );
}

interface QuestionMediaProps extends QuestionProps {
    part: QuestionPart & { id: string };
    phase: string;
}

/** A single file of the question. It can have effects, or be hidden. */
function QuestionMedia({
    part,
    phase,
    game,
    round,
    clips,
    covered,
    removals,
    assets,
    hostNow,
    isSolved,
    control,
}: QuestionMediaProps) {
    const { id, type, value } = part;
    const rules = mediaRules(game, part);
    const effects = effectsOf(game, part);
    const shared = {
        assets,
        path: value,
        phase,
        isCovered: covered.includes(id),
        // Afterwards, there is nothing to hide anymore.
        onCover: control && !isSolved ? (hide: boolean) => control.cover(id, hide) : undefined,
    };
    const playing = {
        clip: clips[id],
        hostNow,
        onCommand: control && ((command: ClipCommand) => control.command(id, command)),
    };
    const hasEffects = effects.length > 0;
    const onForward = control && isSolved && hasEffects ? () => control.forward(id) : undefined;
    if (hasEffects && type === 'image') {
        return (
            <AnimatedImage
                {...shared}
                {...playing}
                effects={effects}
                seed={seedFor(part)}
                isSolved={isSolved}
                onForward={onForward}
            />
        );
    }
    return type === 'video' || type === 'audio' ? (
        <ClipPlayer
            {...shared}
            {...playing}
            kind={type}
            onSeek={control && isSolved ? (position) => control.seek(id, position) : undefined}
            effects={
                hasEffects ? { effects, seed: seedFor(part), removal: removals[id], isSolved } : undefined
            }
            onRemoveEffects={onForward}
        />
    ) : (
        <QuestionImage
            {...shared}
            isHost={control !== undefined}
            hasCoverButton={rules.coverBefore || (rules.coverOnBuzz && hasBuzzer(round.answerType))}
        />
    );
}
