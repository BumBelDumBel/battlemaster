import { useMemo, useState, type ReactNode } from 'react';
import type { PlayerInfo } from '@/application/protocol/battleView.ts';
import type { SpotTarget } from '@/domain/geo/flat.ts';
import type { AssetSource } from '@/presentation/gameModules/gameUi.ts';
import { avatarColor } from '@/presentation/widgets/avatarColor.ts';
import { Button } from '@/presentation/widgets/Button.tsx';
import {
    ImageMap,
    WHOLE_IMAGE,
    type ImagePin,
    type ImageView,
} from '@/presentation/widgets/ImageMap/ImageMap.tsx';
import type { Answers } from '../logic/judging.ts';
import type { GivenAnswer } from '../logic/round.ts';
import type { ImagePinType } from '../logic/schema.ts';
import styles from './ImageScene.module.css';
import { useGameTexts } from './texts.ts';

/** Of everyone who has a pin. */
export function spotPinsOf(
    players: readonly PlayerInfo[],
    answers: Answers,
    options: { hasNames: boolean; isDraft: boolean },
): ImagePin[] {
    return players.flatMap(({ id, name }, index) => {
        const answer = answers[id];
        if (!answer || !('x' in answer)) return [];
        const pin = { id, spot: answer, color: avatarColor(index), isDraft: options.isDraft };
        return [options.hasNames ? { ...pin, label: name } : pin];
    });
}

interface ViewState {
    view: ImageView;
    /** With the solution, it is on top of the other one at first. */
    showsSolutionImage: boolean;
}

const START: ViewState = { view: WHOLE_IMAGE, showsSolutionImage: true };

/** What someone looks at, only for themselves. Everyone sees the whole picture again with the solution. */
export function useImageView(isSolved: boolean) {
    const [state, setState] = useState({ ...START, isSolved });
    const current = state.isSolved === isSolved ? state : { ...START, isSolved };
    return {
        ...current,
        change: (changes: Partial<ViewState>) => setState({ ...current, ...changes }),
    };
}
export type ImageViewControl = ReturnType<typeof useImageView>;

interface ImageButtonsProps {
    answerType: ImagePinType;
    control: ImageViewControl;
}

/** For resetting the view, and for switching between both pictures as soon as everyone may see them. */
export function ImageButtons({ answerType, control }: ImageButtonsProps) {
    const t = useGameTexts();
    const { isSolved, showsSolutionImage, change } = control;
    return (
        <div className={styles.buttons}>
            <Button icon="restart" onClick={() => change({ view: WHOLE_IMAGE })}>
                {t('play.resetMap')}
            </Button>
            {isSolved && answerType.solutionImage !== undefined && (
                <Button icon="image" onClick={() => change({ showsSolutionImage: !showsSolutionImage })}>
                    {t(showsSolutionImage ? 'play.showOriginal' : 'play.showSolutionImage')}
                </Button>
            )}
        </div>
    );
}

interface ImageSceneProps {
    answerType: ImagePinType;
    control: ImageViewControl;
    assets: AssetSource;
    pins: readonly ImagePin[];
    /** The pin that can be moved. */
    ownPin?: string | null;
    /** Null as long as it is not revealed. For the host, it is always there. */
    target: SpotTarget | null;
    onPlace?: ((spot: GivenAnswer & { x: number; y: number }) => void) | undefined;
    /** Below the picture. */
    controls?: ReactNode;
    /** Question and solution. */
    children: ReactNode;
}

/** A picture that gets all the space that is left, with the question above and its media next to it. */
export function ImageScene(props: ImageSceneProps) {
    const { answerType, control, assets, pins, ownPin = null, target, onPlace, controls, children } = props;
    const t = useGameTexts();
    const { image, solutionImage, ratio = 1 } = answerType;
    const { view, isSolved, showsSolutionImage, change } = control;
    const topPath = isSolved && showsSolutionImage ? solutionImage : undefined;
    return (
        <div className={styles.scene}>
            {children}
            <div className={styles.picture}>
                {image !== undefined && (
                    <ImageMap
                        path={image}
                        topPath={topPath}
                        ratio={ratio}
                        assets={assets}
                        label={t('play.imageMap')}
                        view={view}
                        onView={(changed) => change({ view: changed })}
                        pins={pins}
                        ownPin={ownPin}
                        target={target}
                        hasWays={isSolved}
                        onPlace={onPlace}
                    />
                )}
            </div>
            {controls !== undefined && <div className={styles.controls}>{controls}</div>}
        </div>
    );
}

/** The pins of everyone else, and the own one. */
export function usePlayerPins(
    players: readonly PlayerInfo[],
    shown: Answers,
    you: string,
    own: GivenAnswer | null,
    isDraft: boolean,
): ImagePin[] {
    return useMemo(() => {
        const others = spotPinsOf(players, shown, { hasNames: true, isDraft: false });
        if (!own || shown[you]) return others;
        return [...others, ...spotPinsOf(players, { [you]: own }, { hasNames: false, isDraft })];
    }, [players, shown, you, own, isDraft]);
}
