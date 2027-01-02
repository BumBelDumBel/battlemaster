import { Switch } from '@/presentation/widgets/Choices.tsx';
import type { AssetSource } from '@/presentation/gameModules/gameUi.ts';
import { EffectPreview } from '@/presentation/widgets/ImageEffects/EffectPreview.tsx';
import { EffectsEditor } from '@/presentation/widgets/ImageEffects/EffectsEditor.tsx';
import { useEffectNames } from '@/presentation/widgets/ImageEffects/useEffectNames.ts';
import { useTexts } from '@/presentation/i18n/texts.ts';
import {
    effectsOf,
    inheritedPlayback,
    mediaKindOf,
    ownPlayback,
    seedFor,
    type AnyPlayback,
    type MediaKind,
} from '../logic/media.ts';
import type { Game, MediaPart } from '../logic/schema.ts';
import styles from './Editor.module.css';
import { InheritableGroup } from './InheritableGroup.tsx';
import { useGameTexts } from './texts.ts';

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
                    hint={t(
                        kind === 'animatedImage'
                            ? 'playback.coverStoppedImageHint'
                            : 'playback.coverStoppedHint',
                    )}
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
    assets: AssetSource;
    onChange(part: MediaPart): void;
}

/** The settings of a single media file, which are either its own or those of the game. */
export function MediaSettings({ game, part, canBuzz, assets, onChange }: MediaSettingsProps) {
    const t = useGameTexts();
    const describe = usePlaybackTags();
    const kind = mediaKindOf(game, part);
    const inherited = inheritedPlayback(game, kind);
    const own = ownPlayback(kind, part);
    const key = kind === 'animatedImage' ? 'animatedPlayback' : 'playback';
    // The playback always belongs to the kind, but the compiler cannot know that.
    const change = (value: AnyPlayback) => onChange({ ...part, [key]: value });
    return (
        <div className={styles.mediaSettings}>
            {part.type !== 'audio' && (
                <EffectSettings game={game} part={part} assets={assets} onChange={onChange} />
            )}
            <InheritableGroup
                // Its switches are different ones.
                key={key}
                icon="play"
                label={t('playback.title')}
                isOwn={{ value: own !== undefined, isMixed: false }}
                tags={describe(inherited, canBuzz)}
                onInherit={() => {
                    const { [key as 'playback']: _own, ...rest } = part;
                    onChange(rest);
                }}
                onOwn={() => change(own ?? inherited)}
            >
                <PlaybackFields kind={kind} value={own ?? inherited} canBuzz={canBuzz} onChange={change} />
            </InheritableGroup>
        </div>
    );
}

type PartWithEffects = Extract<MediaPart, { type: 'image' | 'video' }>;

interface EffectSettingsProps {
    game: Game;
    part: PartWithEffects;
    assets: AssetSource;
    onChange(part: PartWithEffects): void;
}

function EffectSettings({ game, part, assets, onChange }: EffectSettingsProps) {
    const app = useTexts();
    const { describe } = useEffectNames();
    const { effects: own, ...rest } = part;
    const inherited = effectsOf(game, rest);
    const effects = own ?? inherited;
    const preview = (
        <EffectPreview
            path={part.value}
            kind={part.type}
            assets={assets}
            effects={effects}
            seed={seedFor(part)}
            onRoll={() => onChange({ ...part, seed: Math.floor(Math.random() * 2 ** 32) })}
        />
    );
    return (
        <>
            <InheritableGroup
                icon="star"
                label={app('effects.title')}
                isOwn={{ value: own !== undefined, isMixed: false }}
                tags={describe(inherited)}
                onInherit={() => onChange(rest)}
                onOwn={() => onChange({ ...part, effects: own ?? [...inherited] })}
            >
                <EffectsEditor
                    effects={effects}
                    onChange={(changed) => onChange({ ...part, effects: changed })}
                >
                    {preview}
                </EffectsEditor>
            </InheritableGroup>
            {own === undefined && effects.length > 0 && preview}
        </>
    );
}
