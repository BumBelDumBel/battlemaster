import type { ReactNode } from 'react';
import type { LoadedBattle, LoadedGame } from '@/application/battle/loadBattle.ts';
import type { BattleView } from '@/application/protocol/battleView.ts';
import { battlePointsFor } from '@/domain/battle/pointAllocation.ts';
import { customRulesOf } from '@/domain/files/battleFile.ts';
import { useTexts } from '../i18n/texts.ts';
import { useAutomaticRules } from '../state/useGameRules.ts';
import { Stage } from '../widgets/Stage.tsx';
import styles from './GameIntro.module.css';
import { roundNumbers } from './RoundScreen.tsx';

interface GameIntroProps {
    view: BattleView;
    battle: LoadedBattle;
    /** The button of the host, or a text for the players. */
    children: ReactNode;
}

/** Gives the host time to explain the rules before the first round. Works the same for all games. */
export function GameIntro({ view, battle, children }: GameIntroProps) {
    const t = useTexts();
    const index = view.game?.index ?? 0;
    const loaded = battle.games[index];
    if (!view.game || !loaded) return null;

    const { winCondition } = loaded.game;
    const { roundIndex, roundCount, tiebreakerIndex } = view.game;
    const goal =
        winCondition.type === 'firstToReach'
            ? t('intro.firstToReach', { count: winCondition.value })
            : t('intro.mostPoints', { count: roundCount });
    const worth = battlePointsFor(battle.battle.pointAllocation, view.finishedGames.length);
    return (
        <Stage className={`${styles.intro} bm-intro`} side={<div className={styles.actions}>{children}</div>}>
            <div className={styles.heading}>
                <p className={styles.number}>
                    {view.game.isTiebreaker
                        ? t('battle.tiebreakerGame')
                        : t('battle.gameNumber', { number: index + 1 })}
                </p>
                <h2 className={`${styles.name} bm-intro-name`}>{view.game.name}</h2>
                {/* Only after resuming a battle. */}
                {roundIndex > 0 && (
                    <p className={styles.resumed}>
                        {tiebreakerIndex === null
                            ? t('intro.continues', roundNumbers(view.game))
                            : t('intro.continuesTiebreaker', { number: tiebreakerIndex + 1 })}
                    </p>
                )}
            </div>
            {loaded.game.showRules !== false && (
                <ul className={`${styles.rules} bm-intro-rules`}>
                    <Rules entry={loaded} />
                    <li>{goal}</li>
                    <li>{t('intro.worth', { count: worth })}</li>
                </ul>
            )}
        </Stage>
    );
}

/** Those of the game itself, or else the automatic ones. */
function Rules({ entry }: { entry: LoadedGame }) {
    const automatic = useAutomaticRules(entry);
    const custom = customRulesOf(entry.game);
    return (custom.length > 0 ? custom : automatic).map((rule, index) => <li key={index}>{rule}</li>);
}
