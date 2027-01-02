import { useMemo, useState, type ReactNode } from 'react';
import type { PlayerRoundProps } from '@/presentation/gameModules/gameUi.ts';
import type { Place } from '@/domain/geo/targets.ts';
import { Button } from '@/presentation/widgets/Button.tsx';
import { Countdown } from '@/presentation/widgets/Countdown.tsx';
import { GameStage } from '@/presentation/widgets/GameStage.tsx';
import type { MapView } from '@/presentation/widgets/WorldMap/MapView.ts';
import { TurnGlow } from '@/presentation/widgets/TurnGlow.tsx';
import { revealedSolution, type GivenAnswer, type PlayerAction, type PlayerView } from '../logic/round.ts';
import { targetOf, type Game, type MapType, type Round } from '../logic/schema.ts';
import { MapScene, pinsOf, ResetView } from './MapScene.tsx';
import { PointWinners } from './PointWinners.tsx';
import { Question } from './Question.tsx';
import styles from './Round.module.css';
import { SolutionBanner } from './SolutionBanner.tsx';
import { useGameTexts } from './texts.ts';
import { useDraft } from './useDraft.ts';

interface PlayerMapRoundProps extends PlayerRoundProps<Game, PlayerView, PlayerAction> {
    round: Round;
    answerType: MapType;
}

const placeOf = (answer: GivenAnswer | null): Place | null => (answer && 'lat' in answer ? answer : null);

/** The pin is placed on the map and logged in below it. */
export function PlayerMapRound(props: PlayerMapRoundProps) {
    const { round, answerType, view, you, players, assets, hostNow, act } = props;
    const [chosen, setChosen] = useState(() => placeOf(view.ownAnswer ?? view.ownDraft));
    const [mapView, setMapView] = useState<MapView | null>(null);
    const canPlace = view.step === 'answering' && !view.ownAnswer;
    const own = canPlace ? chosen : placeOf(view.ownAnswer);
    const solution = revealedSolution(round, view);
    const isSolved = solution !== null;
    const target = useMemo(() => (isSolved ? targetOf(round.answer) : null), [isSolved, round]);

    // The view is a new object with every message, even if nothing has changed.
    const key = JSON.stringify([own, view.shown, players.map(({ id, name }) => [id, name])]);
    const pins = useMemo(() => {
        const options = { hasNames: true, isDraft: false };
        const others = pinsOf(players, view.shown, options);
        if (!own || view.shown[you]) return others;
        return [...others, ...pinsOf(players, { [you]: own }, { hasNames: false, isDraft: canPlace })];
        // eslint-disable-next-line react-hooks/exhaustive-deps -- see above
    }, [key, canPlace]);

    // Next to the text, as it would cover the map otherwise.
    const countdown = <Countdown timer={view.timer} hostNow={hostNow} />;
    const reset = <ResetView answerType={answerType} isSolved={isSolved} view={mapView} />;
    return (
        <>
            <TurnGlow isOn={view.timer !== null} timer={view.timer} hostNow={hostNow} />
            <GameStage
                main={
                    <MapScene
                        answerType={answerType}
                        pins={pins}
                        ownPin={canPlace ? you : null}
                        shown={Object.keys(view.shown)}
                        target={target}
                        isSolved={isSolved}
                        view={mapView}
                        onReady={setMapView}
                        onPlace={canPlace ? setChosen : undefined}
                    >
                        <Question
                            round={round}
                            game={props.game}
                            clips={view.clips}
                            covered={view.covered}
                            removals={view.removals}
                            assets={assets}
                            hostNow={hostNow}
                            isSolved={isSolved}
                        />
                        {solution !== null && <SolutionBanner answerType={answerType} answer={solution} />}
                    </MapScene>
                }
                center={
                    <div className={styles.center}>
                        {canPlace ? (
                            <PinForm
                                countdown={countdown}
                                reset={reset}
                                place={chosen}
                                draft={placeOf(view.ownDraft)}
                                onDraft={(answer) => act({ type: 'draft', answer })}
                                onLogIn={(answer) => act({ type: 'answer', answer })}
                            />
                        ) : (
                            <div className={`${styles.mapStatus} bm-own-answer`}>
                                <div role="status">
                                    {view.points ? (
                                        <PointWinners points={view.points} players={players} />
                                    ) : (
                                        <PinStatus
                                            countdown={countdown}
                                            hasPin={own !== null}
                                            isOpen={view.step === 'answering'}
                                        />
                                    )}
                                </div>
                                {reset}
                            </div>
                        )}
                    </div>
                }
            />
        </>
    );
}

interface PinStatusProps {
    countdown: ReactNode;
    hasPin: boolean;
    isOpen: boolean;
}

function PinStatus({ countdown, hasPin, isOpen }: PinStatusProps) {
    const t = useGameTexts();
    return (
        <div className={styles.pinStatus}>
            <div>
                <p>{hasPin ? t('play.pinLoggedIn') : t('play.noAnswer')}</p>
                <p className={styles.hint}>{isOpen ? t('play.waitForOthers') : t('play.judging')}</p>
            </div>
            {countdown}
        </div>
    );
}

interface PinFormProps {
    countdown: ReactNode;
    reset: ReactNode;
    place: Place | null;
    /** What the host knows. */
    draft: Place | null;
    onDraft(answer: GivenAnswer | null): void;
    onLogIn(answer: GivenAnswer): void;
}

/** Only exists as long as the pin can be changed, so that nothing is sent afterwards. */
function PinForm({ countdown, reset, place, draft, onDraft, onLogIn }: PinFormProps) {
    const t = useGameTexts();
    useDraft(place, draft, onDraft);
    return (
        <form
            className={styles.form}
            onSubmit={(event) => {
                event.preventDefault();
                if (place) onLogIn(place);
            }}
        >
            <div className={styles.mapHint}>
                <p>{place ? t('play.movePin') : t('play.placePin')}</p>
                {countdown}
            </div>
            <div className={styles.mapActions}>
                {reset}
                <Button type="submit" look="primary" size="large" disabled={!place}>
                    {t('play.logIn')}
                </Button>
            </div>
        </form>
    );
}
