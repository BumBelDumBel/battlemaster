import { FieldRow } from '@/presentation/widgets/Card.tsx';
import { common } from '@/presentation/widgets/commonValue.ts';
import { InheritableGroup } from '@/presentation/widgets/InheritableGroup.tsx';
import { PointsField } from '@/presentation/widgets/PointsFields.tsx';
import { NothingLeftField, StrikeCountField } from '@/presentation/widgets/StrikeFields.tsx';
import { useTexts } from '@/presentation/i18n/texts.ts';
import type { Game, Round } from '../logic/schema.ts';
import { inheritedSettings, resolveSettings, type RoundSettings } from '../logic/settings.ts';
import { useGameTexts } from './texts.ts';

interface InheritableSettingsProps {
    game: Game;
    /** More than one if several rounds are edited together. */
    rounds: readonly Round[];
    onChange(change: (round: Round) => Round): void;
}

/** Strikes, points and the end of a round. Each of them is either inherited or an own value. */
export function InheritableSettings({ game, rounds, onChange }: InheritableSettingsProps) {
    const t = useGameTexts();
    const appText = useTexts();
    const inherited = inheritedSettings(game);
    const valueOf = <K extends keyof RoundSettings>(key: K) =>
        common(rounds, (round) => resolveSettings(game, round)[key]);
    const set = (changes: Partial<RoundSettings>) => onChange((round) => ({ ...round, ...changes }));
    const groupFor = (key: keyof RoundSettings) => ({
        isOwn: common(rounds, (round) => round[key] !== undefined),
        onInherit: () =>
            onChange((round) => {
                const { [key]: _old, ...rest } = round;
                return rest;
            }),
        // What was inherited is a good start.
        onOwn: () => onChange((round) => ({ ...round, [key]: resolveSettings(game, round)[key] })),
    });
    return (
        <>
            <InheritableGroup
                icon="close"
                label={appText('strikes.title')}
                tags={[appText('strikes.tag', { count: inherited.strikes })]}
                {...groupFor('strikes')}
            >
                <StrikeCountField {...valueOf('strikes')} onChange={(strikes) => set({ strikes })} />
            </InheritableGroup>
            <InheritableGroup
                icon="star"
                label={t('editor.points')}
                tags={[t('editor.pointsTag', { count: inherited.points })]}
                {...groupFor('points')}
            >
                <FieldRow>
                    <PointsField
                        label={t('editor.pointsForWinning')}
                        {...valueOf('points')}
                        onChange={(points) => set({ points })}
                    />
                </FieldRow>
            </InheritableGroup>
            <InheritableGroup
                icon="players"
                label={appText('strikes.nothingLeft')}
                tags={[appText(`strikes.nothingLeftOptions.${inherited.nothingLeft}`)]}
                {...groupFor('nothingLeft')}
            >
                <NothingLeftField
                    {...valueOf('nothingLeft')}
                    hasOneStrike={rounds.every((round) => resolveSettings(game, round).strikes === 1)}
                    onChange={(nothingLeft) => set({ nothingLeft })}
                />
            </InheritableGroup>
        </>
    );
}
