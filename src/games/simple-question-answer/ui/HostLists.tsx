import type { CSSProperties } from 'react';
import type { PlayerInfo } from '@/application/protocol/battleView.ts';
import { nameOfEntry, spellingsOf } from '@/domain/texts/matching.ts';
import { avatarColor } from '@/presentation/widgets/avatarColor.ts';
import { Button } from '@/presentation/widgets/Button.tsx';
import { SearchDropdown } from '@/presentation/widgets/SearchDropdown.tsx';
import {
    entriesOf,
    unknownTexts,
    verdictOf,
    type Part,
    type UnknownText,
    type Verdict,
} from '../logic/lists.ts';
import { partsOf, type HostAction, type RoundState } from '../logic/round.ts';
import type { Round } from '../logic/schema.ts';
import { FoundList, TextLists } from './ListBoard.tsx';
import styles from './ListBoard.module.css';
import { useGameTexts } from './texts.ts';

interface HostListsProps {
    round: Round;
    state: RoundState;
    players: readonly PlayerInfo[];
    isSolved: boolean;
    act(action: HostAction): void;
}

/** The host sees everything that is typed right away, and judges what is not in the list. */
export function HostLists({ round, state, players, isSolved, act }: HostListsProps) {
    const t = useGameTexts();
    const { step, answers, drafts, shown, verdicts } = state;
    const entries = entriesOf(round.answer);
    const all = { ...drafts, ...answers };
    const parts = Object.fromEntries(
        Object.entries(all).map(([id, answer]) => [id, partsOf(round, answer, verdicts)]),
    );
    /** Nothing is wrong before the host has decided about it. */
    const decidedParts = Object.fromEntries(
        Object.entries(all).map(([id, answer]) => [
            id,
            (parts[id] ?? []).map((part, index): Part => {
                const text = 'texts' in answer ? (answer.texts[index] ?? '') : '';
                return verdictOf(entries, text, verdicts) === undefined ? { result: 'empty' } : part;
            }),
        ]),
    );
    if (isSolved) {
        const { answerType } = round;
        return (
            <FoundList
                entries={entries}
                isComplete={answerType.type === 'nameMany' && answerType.isComplete}
                players={players}
                answers={all}
                parts={parts}
            />
        );
    }
    const unknown = step === 'closed' ? unknownTexts(entries, answers) : [];
    return (
        <>
            {step === 'closed' && (
                <section className={`${styles.unknown} bm-unknown-texts`} aria-label={t('list.unknown')}>
                    <h3>{t('list.unknown')}</h3>
                    <p>{t(unknown.length > 0 ? 'list.unknownHint' : 'list.allKnown')}</p>
                    <ul>
                        {unknown.map((found) => (
                            <UnknownRow
                                key={found.key}
                                found={found}
                                entries={entries}
                                verdict={verdicts[found.key]}
                                players={players}
                                onJudge={(verdict) => act({ type: 'judgeText', key: found.key, verdict })}
                            />
                        ))}
                    </ul>
                </section>
            )}
            <TextLists
                players={players}
                answers={all}
                parts={decidedParts}
                hidden={Object.keys(all).filter((id) => !shown.includes(id))}
            />
        </>
    );
}

interface UnknownRowProps {
    found: UnknownText;
    entries: readonly string[];
    /** Undefined as long as nothing is decided. */
    verdict: Verdict | undefined;
    players: readonly PlayerInfo[];
    /** Null takes the decision back. */
    onJudge(verdict: Verdict | null): void;
}

function UnknownRow({ found, entries, verdict, players, onJudge }: UnknownRowProps) {
    const t = useGameTexts();
    const { text, playerIds } = found;
    const options = entries.flatMap((entry, index) => {
        const name = nameOfEntry(entry);
        return name ? [{ value: String(index), name, aliases: spellingsOf(entry).slice(1) }] : [];
    });
    const toggle = (wanted: boolean) => onJudge(verdict === wanted ? null : wanted);
    return (
        <li>
            <button
                type="button"
                className={styles.text}
                aria-label={t('list.copy', { text })}
                onClick={() => void navigator.clipboard.writeText(text).catch(() => undefined)}
            >
                {text}
                {players.map(
                    ({ id, name }, index) =>
                        playerIds.includes(id) && (
                            <span
                                key={id}
                                className={styles.dot}
                                title={name}
                                style={{ '--player-color': avatarColor(index) } as CSSProperties}
                            />
                        ),
                )}
            </button>
            {options.length > 0 ? (
                <SearchDropdown
                    label={t('list.belongsTo', { text })}
                    hidesLabel
                    placeholder={t('list.noEntry')}
                    options={options}
                    selected={typeof verdict === 'number' ? [String(verdict)] : []}
                    onChange={([chosen]) => {
                        if (chosen !== undefined) onJudge(Number(chosen));
                    }}
                />
            ) : (
                <span />
            )}
            <span className={styles.verdicts}>
                <Button
                    icon="check"
                    look={verdict === true ? 'correct' : 'normal'}
                    aria-label={t('list.accept', { text })}
                    aria-pressed={verdict === true}
                    onClick={() => toggle(true)}
                />
                <Button
                    icon="close"
                    look={verdict === false ? 'wrong' : 'normal'}
                    aria-label={t('list.reject', { text })}
                    aria-pressed={verdict === false}
                    onClick={() => toggle(false)}
                />
            </span>
        </li>
    );
}
