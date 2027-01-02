import { itemName } from '@/domain/items.ts';
import { playersLeft } from '@/domain/strikes.ts';
import { useNames } from '@/presentation/state/useNames.ts';
import { Button } from '@/presentation/widgets/Button.tsx';
import { GameStage } from '@/presentation/widgets/GameStage.tsx';
import { Notice } from '@/presentation/widgets/Notice.tsx';
import { TimeBar } from '@/presentation/widgets/TimeBar.tsx';
import { questionsOf } from '../logic/pool.ts';
import { isAtEnd, questionsLeft, type RapidState, type RapidView } from '../logic/rapid.ts';
import type { RapidRound } from '../logic/schema.ts';
import { resolveSettings } from '../logic/settings.ts';
import {
    EndRound,
    Hint,
    HostPanel,
    PauseButton,
    PausedControls,
    Status,
    StrikeControls,
    type HostProps,
} from './Controls.tsx';
import { HostList } from './HostList.tsx';
import { numberOf, RapidScene } from './RapidScene.tsx';
import { useGameTexts } from './texts.ts';

type Props = HostProps<RapidState> & { round: RapidRound; view: RapidView };

export function RapidHost(props: Props) {
    const t = useGameTexts();
    return (
        <GameStage
            main={<RapidScene {...props} />}
            hostButtons={<EndRound {...props} text={t('host.endRoundWithoutPoints')} />}
            side={
                <>
                    <Solution {...props} />
                    <HostPanel {...props}>
                        <Controls {...props} />
                    </HostPanel>
                </>
            }
            editControls={(player) => <StrikeControls {...props} player={player} />}
        />
    );
}

/** Enough for reading the next ones aloud. */
const SHOWN_AHEAD = 20;

/** The current question with its answer, and those that follow. */
function Solution({ game, round, state }: Props) {
    const t = useGameTexts();
    const { step, position, skipped } = state;
    const questions = questionsOf(game, round, state);
    return (
        <HostList
            label={t('host.solution')}
            head={t('rapid.left', { count: questionsLeft(state, round, game) })}
            current={step === 'finished' ? null : position}
            rows={questions.slice(0, position + SHOWN_AHEAD).map((question, index) => ({
                key: index,
                number: index < skipped ? null : index - skipped + 1,
                name: itemName(question),
                detail: index < skipped ? t('rapid.skipped') : undefined,
                mark: question.answer
                    ? { icon: 'check', text: t('rapid.true'), isWrong: false }
                    : { icon: 'close', text: t('rapid.false'), isWrong: true },
                isDone: index < position + (step === 'reveal' || step === 'finished' ? 1 : 0),
            }))}
        />
    );
}

function Controls(props: Props) {
    const t = useGameTexts();
    const { game, round, state, players, act, hostNow } = props;
    const names = useNames(players);
    const { step, until, strikes, strikeLimit, skipped, answers } = state;
    const ids = players.map(({ id }) => id);
    const left = playersLeft(strikes, ids, strikeLimit);
    switch (step) {
        case 'ready':
            return (
                <>
                    <Hint>{t('rapid.readyHint')}</Hint>
                    <Button
                        icon="next"
                        disabled={questionsLeft(state, round, game) <= 1}
                        onClick={() => act({ type: 'skip', isBack: false })}
                    >
                        {t('rapid.skip')}
                    </Button>
                    {skipped > 0 && (
                        <Button icon="undo" onClick={() => act({ type: 'skip', isBack: true })}>
                            {t('rapid.skipBack')}
                        </Button>
                    )}
                    <Button look="primary" size="large" icon="play" onClick={() => act({ type: 'start' })}>
                        {t('host.start')}
                    </Button>
                </>
            );
        case 'countdown':
            return <PauseButton {...props} />;
        case 'item':
        case 'reveal': {
            const { seconds } = resolveSettings(game, round);
            const wrong = state.results.at(-1)?.wrong ?? [];
            return (
                <>
                    <Status>{t('rapid.question', { number: numberOf(state) })}</Status>
                    <Hint>
                        {step === 'item'
                            ? t('rapid.answered', { count: Object.keys(answers).length, total: left.length })
                            : state.isSpared
                              ? t('rapid.spared')
                              : wrong.length > 0
                                ? t('rapid.wrong', { names: names(wrong) })
                                : t('rapid.allRight')}
                    </Hint>
                    <TimeBar until={step === 'item' ? until : null} seconds={seconds} hostNow={hostNow} />
                    <PauseButton {...props} />
                </>
            );
        }
        case 'paused':
            return (
                <PausedControls {...props} players={players.filter(({ id }) => left.includes(id))}>
                    {isAtEnd(state, round, { game, players: ids.map((id) => ({ id, connected: true })) }) && (
                        <Notice tone="info">{t('rapid.pausedAtEnd')}</Notice>
                    )}
                    <Hint>{t('host.strikesHint')}</Hint>
                </PausedControls>
            );
        case 'finished':
            return null;
    }
}
