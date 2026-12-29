import type { ClipCommand, Clips } from '@/domain/media/clips.ts';
import type { AssetSource } from '@/presentation/gameModules/gameUi.ts';
import { AnimatedImage } from '@/presentation/widgets/AnimatedImage.tsx';
import { ClipPlayer } from '@/presentation/widgets/ClipPlayer.tsx';
import { MediaArea, QuestionBlock, QuestionImage, QuestionText } from '@/presentation/widgets/Question.tsx';
import { effectsOf, mediaRules, seedFor } from '../logic/media.ts';
import { hasBuzzer, type Game, type Round } from '../logic/schema.ts';

interface QuestionProps {
    game: Game;
    round: Round;
    clips: Clips;
    /** The images and videos that players must not see. */
    covered: readonly string[];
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

/** All texts of the question at the top, and all pictures and clips below. */
export function Question({ game, round, clips, covered, assets, hostNow, isSolved, control }: QuestionProps) {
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
                    {media.map((part) => {
                        const { id, type, value } = part;
                        const rules = mediaRules(game, part);
                        const isCovered = covered.includes(id);
                        // Afterwards, there is nothing to hide anymore.
                        const onCover =
                            control && !isSolved ? (hide: boolean) => control.cover(id, hide) : undefined;
                        const effects = effectsOf(game, part);
                        if (effects.length > 0) {
                            return (
                                <AnimatedImage
                                    key={id}
                                    assets={assets}
                                    path={value}
                                    effects={effects}
                                    seed={seedFor(part)}
                                    clip={clips[id]}
                                    hostNow={hostNow}
                                    phase={phase}
                                    isSolved={isSolved}
                                    isCovered={isCovered}
                                    onCommand={control && ((command) => control.command(id, command))}
                                    onForward={control && isSolved ? () => control.forward(id) : undefined}
                                    onCover={onCover}
                                />
                            );
                        }
                        return type === 'video' || type === 'audio' ? (
                            <ClipPlayer
                                key={id}
                                kind={type}
                                assets={assets}
                                path={value}
                                clip={clips[id]}
                                hostNow={hostNow}
                                phase={phase}
                                isCovered={isCovered}
                                onCommand={control && ((command) => control.command(id, command))}
                                onSeek={
                                    control && isSolved ? (position) => control.seek(id, position) : undefined
                                }
                                onCover={onCover}
                            />
                        ) : (
                            <QuestionImage
                                key={id}
                                assets={assets}
                                path={value}
                                phase={phase}
                                isHost={control !== undefined}
                                isCovered={isCovered}
                                hasCoverButton={
                                    rules.coverBefore || (rules.coverOnBuzz && hasBuzzer(round.answerType))
                                }
                                onCover={onCover}
                            />
                        );
                    })}
                </MediaArea>
            )}
        </>
    );
}
