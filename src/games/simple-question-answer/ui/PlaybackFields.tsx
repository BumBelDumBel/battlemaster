import { Switch } from '@/presentation/widgets/Choices.tsx';
import type { AnyPlayback, PlaybackOf } from '../logic/media.ts';
import { inheritedPlayback } from '../logic/media.ts';
import type { Game, MediaPart } from '../logic/schema.ts';
import styles from './Editor.module.css';
import { InheritableGroup } from './InheritableGroup.tsx';
import { useGameTexts } from './texts.ts';

export type MediaKind = keyof PlaybackOf;

interface PlaybackFieldsProps {
    kind: MediaKind;
    value: AnyPlayback;
    /** Whether anyone can buzz. Otherwise, some settings have no effect. */
    canBuzz: boolean;
    onChange(value: AnyPlayback): void;
}

/** Everything that can be set for this kind of media. */
export function PlaybackFields({ kind, value, canBuzz, onChange }: PlaybackFieldsProps) {
    const t = useGameTexts();
    const startsItself = 'autoStart' in value && value.autoStart;
    return (
        <div className={styles.switches}>
            {'autoStart' in value && (
                <Switch
                    label={t('playback.autoStart')}
                    hint={t('playback.autoStartHint')}
                    checked={value.autoStart}
                    onChange={(autoStart) => onChange({ ...value, autoStart })}
                />
            )}
            {'coverBefore' in value && (
                <Switch
                    label={t('playback.coverBefore')}
                    hint={t(kind === 'image' ? 'playback.coverImageHint' : 'playback.coverVideoHint')}
                    disabled={startsItself}
                    checked={value.coverBefore}
                    onChange={(coverBefore) => onChange({ ...value, coverBefore })}
                />
            )}
            {'coverStopped' in value && (
                <Switch
                    label={t('playback.coverStopped')}
                    hint={t('playback.coverStoppedHint')}
                    checked={value.coverStopped}
                    onChange={(coverStopped) => onChange({ ...value, coverStopped })}
                />
            )}
            {'coverOnBuzz' in value && canBuzz && (
                <Switch
                    label={t('playback.coverOnBuzz')}
                    hint={t('playback.coverOnBuzzHint')}
                    checked={value.coverOnBuzz}
                    onChange={(coverOnBuzz) => onChange({ ...value, coverOnBuzz })}
                />
            )}
            {'stopOnBuzz' in value && canBuzz && (
                <Switch
                    label={t('playback.stopOnBuzz')}
                    hint={t('playback.stopOnBuzzHint')}
                    checked={value.stopOnBuzz}
                    onChange={(stopOnBuzz) => onChange({ ...value, stopOnBuzz })}
                />
            )}
        </div>
    );
}

/** Describes the settings in a few words. */
export function usePlaybackTags() {
    const t = useGameTexts();
    return (value: AnyPlayback, canBuzz: boolean): string[] => {
        const startsItself = 'autoStart' in value && value.autoStart;
        const tags = [
            ...('autoStart' in value
                ? [t(startsItself ? 'playback.tags.autoStart' : 'playback.tags.manual')]
                : []),
            ...('coverBefore' in value && value.coverBefore && !startsItself
                ? [t('playback.tags.coverBefore')]
                : []),
            ...('coverStopped' in value && value.coverStopped ? [t('playback.tags.coverStopped')] : []),
            ...('coverOnBuzz' in value && value.coverOnBuzz && canBuzz
                ? [t('playback.tags.coverOnBuzz')]
                : []),
            ...('stopOnBuzz' in value && !value.stopOnBuzz && canBuzz ? [t('playback.tags.playsOn')] : []),
        ];
        return tags.length > 0 ? tags : [t('playback.tags.visible')];
    };
}

interface MediaSettingsProps {
    game: Game;
    part: MediaPart;
    canBuzz: boolean;
    onChange(part: MediaPart): void;
}

/** The settings of a single media file, which are either its own or those of the game. */
export function MediaSettings({ game, part, canBuzz, onChange }: MediaSettingsProps) {
    const t = useGameTexts();
    const describe = usePlaybackTags();
    const inherited = inheritedPlayback(game, part.type);
    const { playback, ...rest } = part;
    // The playback always belongs to the kind, but the compiler cannot know that.
    const change = (value: AnyPlayback) => onChange({ ...rest, playback: value } as MediaPart);
    return (
        <InheritableGroup
            icon="play"
            label={t('playback.title')}
            isOwn={{ value: playback !== undefined, isMixed: false }}
            tags={describe(inherited, canBuzz)}
            onInherit={() => onChange(rest)}
            onOwn={() => change(playback ?? inherited)}
        >
            <PlaybackFields
                kind={part.type}
                value={playback ?? inherited}
                canBuzz={canBuzz}
                onChange={change}
            />
        </InheritableGroup>
    );
}
