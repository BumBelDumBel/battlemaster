import { useState } from 'react';
import type { PlayerInfo } from '@/application/protocol/battleView.ts';
import type { HostRoundProps } from '@/presentation/gameModules/gameUi.ts';
import { useNames } from '@/presentation/state/useNames.ts';
import { Button, IconButton } from '@/presentation/widgets/Button.tsx';
import { GameStage } from '@/presentation/widgets/GameStage.tsx';
import { Notice } from '@/presentation/widgets/Notice.tsx';
import { PointWinners } from '@/presentation/widgets/PointWinners.tsx';
import { ConfirmDialog } from '@/presentation/widgets/Popup.tsx';
import { QuestionBlock, QuestionText } from '@/presentation/widgets/Question.tsx';
import { TimerControls } from '@/presentation/widgets/TimerControls.tsx';
import { rulesFor } from '../logic/kinds.ts';
import {
    isFinished,
    isOpen,
    strikeOptions,
    totalPoints,
    winnersOf,
    type HostAction,
    type RoundState,
} from '../logic/round.ts';
import type { Game, Round } from '../logic/schema.ts';
import { inheritedSettings, TURN_SECONDS } from '../logic/settings.ts';
import { Board } from './Board.tsx';
import { EntrySearch } from './EntrySearch.tsx';
import styles from './HostRound.module.css';
import { useGameTexts } from './texts.ts';

type Props = HostRoundProps<Game, RoundState, HostAction>;
type RoundProps = Props & { round: Round };

export function HostRound(props: Props) {
    const { game, roundIndex, state, assets } = props;
    const round = game.rounds[roundIndex];
    if (!round) return null;
    return (
        <GameStage
            main={
                <>
                    <QuestionBlock>
                        <QuestionText>{round.question}</QuestionText>
                    </QuestionBlock>
                    <Board round={round} shown={state} assets={assets} />
                </>
            }
            hostButtons={<EndRound {...props} />}
            side={
                <>
                    <EntrySearch
                        round={round}
                        state={state}
                        onAccept={(move) => props.act({ type: 'accept', move })}
                        onShow={(item) => props.act({ type: 'show', item })}
                        onStrike={() => props.act({ type: 'strike', playerId: state.turn })}
                    />
                    <Controls {...props} round={round} />
                </>
            }
            editControls={(player) => <PlayerControls {...props} player={player} />}
        />
    );
}

/** What the host can do in the current step. */
function Controls(props: RoundProps) {
    const { state, players } = props;
    return (
        <section className={`${styles.panel} bm-host-panel`}>
            {isFinished(state) ? (
                <PointWinners points={totalPoints(state)} players={players} />
            ) : isOpen(state) ? (
                <TurnControls {...props} />
            ) : (
                <DecidedControls {...props} />
            )}
        </section>
    );
}

function TurnControls({ game, state, players, act, hostNow }: RoundProps) {
    const t = useGameTexts();
    const player = players.find(({ id }) => id === state.turn);
    const name = player?.name ?? '';
    return (
        <>
            <p className={styles.status} role="status">
                {t('host.turnOf', { name })}
            </p>
            {player?.connected === false && (
                <Notice tone="warning">{t('host.disconnected', { name })}</Notice>
            )}
            <div className={styles.buttons}>
                <Button
                    look="wrong"
                    size="large"
                    icon="close"
                    onClick={() => act({ type: 'strike', playerId: state.turn })}
                >
                    {t('host.strike')}
                </Button>
            </div>
            <TakeStrike state={state} players={players} act={act} />
            <TimerControls
                lengths={TURN_SECONDS}
                preselected={inheritedSettings(game).timerSeconds}
                timer={state.timer}
                hostNow={hostNow}
                onStart={(seconds) => {
                    const length = TURN_SECONDS.find((option) => option === seconds);
                    if (length) act({ type: 'startTimer', seconds: length });
                }}
                onStop={() => act({ type: 'stopTimer' })}
            />
        </>
    );
}

/** Only for the last one, as long as nothing else has happened. All others are in the menus. */
function TakeStrike({ state, players, act }: Pick<Props, 'state' | 'players' | 'act'>) {
    const t = useGameTexts();
    const { lastStrike } = state;
    if (lastStrike === null) return null;
    const name = players.find(({ id }) => id === lastStrike)?.name ?? '';
    return (
        <Button icon="undo" onClick={() => act({ type: 'takeStrike', playerId: lastStrike })}>
            {t('host.takeStrike', { name })}
        </Button>
    );
}

function DecidedControls(props: RoundProps) {
    const { round, state, players, act } = props;
    const t = useGameTexts();
    const names = useNames(players);
    const winners = winnersOf(state, props);
    const isMissing = rulesFor(round).missing(round, state).length > 0;
    return (
        <>
            <p className={styles.status} role="status">
                {winners.length === 0
                    ? t('host.noWinner')
                    : t('host.winners', { names: names(winners), count: winners.length })}
            </p>
            <p className={styles.hint}>{t('host.decidedHint')}</p>
            <TakeStrike state={state} players={players} act={act} />
            {isMissing && (
                <Button icon="visible" onClick={() => act({ type: 'showAll' })}>
                    {t('host.showAll')}
                </Button>
            )}
            <Button look="primary" size="large" onClick={() => act({ type: 'finish' })}>
                {t('host.finish')}
            </Button>
        </>
    );
}

/** In the edit menu, next to the points. */
function PlayerControls({ state, act, player: { id, name } }: Props & { player: PlayerInfo }) {
    const t = useGameTexts();
    const { canGet, canLose, canHaveTurn } = strikeOptions(state, id);
    return (
        <span className={styles.playerControls}>
            <IconButton
                icon="close"
                label={t('host.giveStrikeTo', { name })}
                disabled={!canGet}
                onClick={() => act({ type: 'strike', playerId: id })}
            />
            <IconButton
                icon="undo"
                label={t('host.takeStrikeFrom', { name })}
                disabled={!canLose}
                onClick={() => act({ type: 'takeStrike', playerId: id })}
            />
            <Button
                aria-label={t('host.giveTurnTo', { name })}
                disabled={!canHaveTurn}
                onClick={() => act({ type: 'setTurn', playerId: id })}
            >
                {t('host.giveTurn')}
            </Button>
        </span>
    );
}

/** Asks first, as a single wrong click would ruin the round. */
function EndRound({ state, act }: Props) {
    const t = useGameTexts();
    const [isAsking, setIsAsking] = useState(false);
    return (
        <>
            <Button icon="stop" disabled={!isOpen(state)} onClick={() => setIsAsking(true)}>
                {t('host.endRound')}
            </Button>
            {isAsking && (
                <ConfirmDialog
                    title={t('host.endRoundQuestion')}
                    text={t('host.endRoundText')}
                    confirmLabel={t('host.endRoundConfirm')}
                    confirmLook="wrong"
                    onConfirm={() => {
                        act({ type: 'endRound' });
                        setIsAsking(false);
                    }}
                    onCancel={() => setIsAsking(false)}
                />
            )}
        </>
    );
}
