import { memo, useLayoutEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { regularRoundCount, type LoadedBattle } from '@/application/battle/loadBattle.ts';
import { LOG_KINDS, type LogEntry, type LogKind } from '@/domain/battle/logEntry.ts';
import { formatNumber } from '@/domain/numbers/numberFormat.ts';
import { useTexts } from '../i18n/texts.ts';
import { IconButton } from '../widgets/Button.tsx';
import { ToggleChip } from '../widgets/Choices.tsx';
import { Icon, type IconName } from '../widgets/Icon.tsx';
import { formatDuration } from '../widgets/QuestionTimer.tsx';
import { groupEntries, type LogGroup } from './logGroups.ts';
import styles from './LogPanel.module.css';

const ICONS: Record<LogKind, IconName> = {
    battle: 'trophy',
    game: 'star',
    round: 'question',
    points: 'plus',
    players: 'players',
    media: 'play',
    timer: 'clock',
};

const timeFormat = new Intl.DateTimeFormat(undefined, {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
});

interface LogPanelProps {
    /** The latest one is at the end. */
    entries: readonly LogEntry[];
    battle: LoadedBattle;
    hiddenKinds: readonly LogKind[];
    onHide(kinds: readonly LogKind[]): void;
    onClose(): void;
}

/** Everything important that has happened in the battle, next to the screen of the host. */
export const LogPanel = memo(function LogPanel({
    entries,
    battle,
    hiddenKinds,
    onHide,
    onClose,
}: LogPanelProps) {
    const t = useTexts();
    const list = useRef<HTMLDivElement>(null);
    const isAtEnd = useRef(true);
    const groups = groupEntries(entries, hiddenKinds);

    // Follows the latest entry, unless the host is reading older ones.
    useLayoutEffect(() => {
        if (list.current && isAtEnd.current) list.current.scrollTop = list.current.scrollHeight;
    }, [entries, hiddenKinds]);

    return (
        <section className={`${styles.panel} bm-log`} aria-label={t('log.title')}>
            <header className={styles.head}>
                <h2 className={styles.title}>{t('log.title')}</h2>
                <IconButton icon="close" label={t('log.close')} small onClick={onClose} />
            </header>
            <div className={styles.kinds} role="group" aria-label={t('log.filter')}>
                {LOG_KINDS.map((kind) => (
                    <ToggleChip
                        key={kind}
                        icon={ICONS[kind]}
                        label={t(`log.kinds.${kind}`)}
                        checked={!hiddenKinds.includes(kind)}
                        onChange={(isShown) =>
                            onHide(
                                isShown
                                    ? hiddenKinds.filter((other) => other !== kind)
                                    : [...hiddenKinds, kind],
                            )
                        }
                    />
                ))}
            </div>
            <div
                ref={list}
                className={styles.entries}
                role="log"
                aria-label={t('log.entries')}
                tabIndex={0}
                onScroll={({ currentTarget: { scrollTop, scrollHeight, clientHeight } }) => {
                    isAtEnd.current = scrollHeight - scrollTop - clientHeight < 8;
                }}
            >
                {groups.length === 0 && (
                    <p className={styles.empty}>{t(entries.length === 0 ? 'log.empty' : 'log.allHidden')}</p>
                )}
                {groups.map((group) => (
                    <Group key={group.key} group={group} battle={battle} />
                ))}
            </div>
        </section>
    );
});

function useTitles({ game, round, isResult }: LogGroup, battle: LoadedBattle) {
    const t = useTexts();
    const loaded = game === undefined ? undefined : battle.games[game];
    if (game === undefined || !loaded) return { gameTitle: t('lobby.title'), roundTitle: null };
    const { name } = loaded.game;
    const isTiebreaker = game >= battle.games.length - battle.battle.tiebreakerCount;
    const gameTitle = isTiebreaker
        ? t('battle.tiebreakerGameTitle', { name })
        : t('battle.gameTitle', { number: game + 1, name });
    if (round === undefined) return { gameTitle, roundTitle: isResult ? t('results.title') : null };
    const regularCount = regularRoundCount(loaded);
    const roundTitle =
        round < regularCount
            ? t('log.round', { number: round + 1 })
            : t('battle.tiebreaker', { number: round - regularCount + 1 });
    return { gameTitle, roundTitle };
}

function Group({ group, battle }: { group: LogGroup; battle: LoadedBattle }) {
    const { gameTitle, roundTitle } = useTitles(group, battle);
    return (
        <>
            {group.isNewGame && <h3 className={styles.game}>{gameTitle}</h3>}
            {roundTitle !== null && <h4 className={styles.round}>{roundTitle}</h4>}
            <ol className={styles.list}>
                {group.entries.map(({ entry, sinceRound }, index) => (
                    <Entry key={index} entry={entry} sinceRound={sinceRound} />
                ))}
            </ol>
        </>
    );
}

function useEntryText(): (entry: LogEntry) => string {
    const { t, i18n } = useTranslation();
    const translate = t as (key: string, options: Record<string, string | number>) => string;
    return ({ code, gameType, players = [], values = {} }) => {
        const options: Record<string, string | number> = {
            names: new Intl.ListFormat(i18n.language, { type: 'conjunction' }).format(players),
        };
        for (const [key, value] of Object.entries(values)) {
            // The number itself decides between singular and plural.
            const isText = typeof value === 'string' || key === 'count';
            const sign = key === 'change' && Number(value) > 0 ? '+' : '';
            options[key] = isText ? value : sign + formatNumber(value);
        }
        // Its keys are only known by the one who has logged it.
        return gameType === undefined
            ? translate(`log.events.${code}`, options)
            : translate(`log.${code}`, { ...options, ns: gameType });
    };
}

const Entry = memo(function Entry({ entry, sinceRound }: { entry: LogEntry; sinceRound: number | null }) {
    const t = useTexts();
    const text = useEntryText();
    return (
        <li className={`${styles.entry} bm-log-entry`} data-kind={entry.kind}>
            <Icon name={ICONS[entry.kind]} className={styles.icon} />
            <span className={styles.text}>{text(entry)}</span>
            <span className={styles.times}>
                <time dateTime={new Date(entry.time).toISOString()}>{timeFormat.format(entry.time)}</time>
                {sinceRound !== null && (
                    <span title={t('log.sinceRound')}>+{formatDuration(sinceRound)}</span>
                )}
            </span>
        </li>
    );
});
