import type { CSSProperties } from 'react';
import type { PlayerInfo } from '@/application/protocol/battleView.ts';
import { nameOfEntry, textKey } from '@/domain/texts/matching.ts';
import { useNames } from '@/presentation/state/useNames.ts';
import { avatarColor } from '@/presentation/widgets/avatarColor.ts';
import { Icon } from '@/presentation/widgets/Icon.tsx';
import type { Answers } from '../logic/judging.ts';
import type { Part } from '../logic/lists.ts';
import styles from './ListBoard.module.css';
import { useGameTexts } from './texts.ts';

type Parts = Readonly<Record<string, readonly Part[]>>;

interface TextListsProps {
    players: readonly PlayerInfo[];
    answers: Answers;
    /** Nobody knows yet what the answers of the others are worth. */
    parts: Parts;
    /** Whose answers only the host can see. */
    hidden?: readonly string[];
}

const RESULT_TEXTS = { right: 'isRight', wrong: 'isWrong', repeated: 'isRepeated', open: 'isOpen' } as const;

/** What everyone has typed, side by side. */
export function TextLists({ players, answers, parts, hidden = [] }: TextListsProps) {
    const t = useGameTexts();
    return (
        <section className={`${styles.lists} bm-text-lists`} aria-label={t('list.players')}>
            {players.map(({ id, name }, index) => {
                const answer = answers[id];
                if (!answer || !('texts' in answer)) return null;
                return (
                    <div
                        key={id}
                        className={`${styles.player} bm-text-list`}
                        style={{ '--player-color': avatarColor(index) } as CSSProperties}
                        data-hidden={hidden.includes(id) || undefined}
                    >
                        <h3>{name}</h3>
                        <ul>
                            {answer.texts.map((text, position) => {
                                const result = parts[id]?.[position]?.result;
                                const label = result && result !== 'empty' ? RESULT_TEXTS[result] : null;
                                return (
                                    <li
                                        key={position}
                                        data-result={result}
                                        title={label ? t(`list.${label}`) : ''}
                                    >
                                        {result === 'right' && <Icon name="check" />}
                                        {result === 'wrong' && <Icon name="close" />}
                                        {text}
                                    </li>
                                );
                            })}
                        </ul>
                    </div>
                );
            })}
        </section>
    );
}

interface FoundListProps {
    entries: readonly string[];
    isComplete: boolean;
    players: readonly PlayerInfo[];
    answers: Answers;
    parts: Parts;
    /** Highlights what this player has found. */
    you?: string;
}

/** All correct answers, and who has found them. */
export function FoundList({ entries, isComplete, players, answers, parts, you }: FoundListProps) {
    const t = useGameTexts();
    const names = useNames(players);
    const finders = new Map<string, { name: string; playerIds: string[] }>(
        entries.flatMap((entry, index) => {
            const name = nameOfEntry(entry);
            return name ? [[String(index), { name, playerIds: [] }]] : [];
        }),
    );
    for (const { id } of players) {
        const answer = answers[id];
        if (!answer || !('texts' in answer)) continue;
        for (const [position, text] of answer.texts.entries()) {
            const part = parts[id]?.[position];
            if (part?.result !== 'right') continue;
            // The host has accepted some that are not in the list.
            const key = part.entry === undefined ? `text ${textKey(text)}` : String(part.entry);
            const found = finders.get(key);
            if (found) found.playerIds.push(id);
            else finders.set(key, { name: text, playerIds: [id] });
        }
    }
    const title = t(isComplete ? 'list.solution' : 'list.examples');
    return (
        <section className={`${styles.found} bm-found-list`} aria-label={title}>
            <h3>{title}</h3>
            {finders.size === 0 ? (
                <p>{t('list.nothing')}</p>
            ) : (
                <ul>
                    {[...finders].map(([key, { name, playerIds }]) => (
                        <li
                            key={key}
                            data-found={playerIds.length > 0 || undefined}
                            data-own={(you !== undefined && playerIds.includes(you)) || undefined}
                            title={playerIds.length > 0 ? t('list.foundBy', { names: names(playerIds) }) : ''}
                        >
                            {name}
                            {playerIds.map((id) => (
                                <span
                                    key={id}
                                    className={styles.dot}
                                    style={
                                        {
                                            '--player-color': avatarColor(
                                                players.findIndex((player) => player.id === id),
                                            ),
                                        } as CSSProperties
                                    }
                                />
                            ))}
                        </li>
                    ))}
                </ul>
            )}
        </section>
    );
}
