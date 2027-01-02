import { useMemo, useState } from 'react';
import type { PlayerRoundProps } from '@/presentation/gameModules/gameUi.ts';
import type { Place } from '@/domain/geo/targets.ts';
import { GameStage } from '@/presentation/widgets/GameStage.tsx';
import type { MapView } from '@/presentation/widgets/WorldMap/MapView.ts';
import { TurnGlow } from '@/presentation/widgets/TurnGlow.tsx';
import { revealedSolution, type GivenAnswer, type PlayerAction, type PlayerView } from '../logic/round.ts';
import { targetOf, type Game, type MapType, type Round } from '../logic/schema.ts';
import { MapScene, pinsOf, ResetView } from './MapScene.tsx';
import { PinPanel } from './PinPanel.tsx';
import { Question } from './Question.tsx';
import { SolutionBanner } from './SolutionBanner.tsx';
import { useGameTexts } from './texts.ts';

interface PlayerMapRoundProps extends PlayerRoundProps<Game, PlayerView, PlayerAction> {
    round: Round;
    answerType: MapType;
}

const placeOf = (answer: GivenAnswer | null): Place | null => (answer && 'lat' in answer ? answer : null);

/** The pin is placed on the map and logged in below it. */
export function PlayerMapRound(props: PlayerMapRoundProps) {
    const { round, answerType, view, you, players, assets, hostNow, act } = props;
    const t = useGameTexts();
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
                    <PinPanel
                        view={view}
                        players={players}
                        hostNow={hostNow}
                        act={act}
                        answer={own}
                        hint={t('play.placePin')}
                        reset={reset}
                    />
                }
            />
        </>
    );
}
