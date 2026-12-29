import { effectsLength, type Effect, type EffectType } from '@/domain/media/effects.ts';
import { formatNumber } from '@/domain/numbers/numberFormat.ts';
import { useTexts } from '../../i18n/texts.ts';

export function useEffectNames() {
    const t = useTexts();
    const nameOf = (type: EffectType) => t(`effects.types.${type}`);
    return {
        nameOf,
        /** All effects and how long they take, in a few words. */
        describe: (effects: readonly Effect[]): string[] =>
            effects.length === 0
                ? [t('effects.none')]
                : [
                      ...new Set(effects.map(({ type }) => nameOf(type))),
                      t('effects.seconds', { seconds: formatNumber(effectsLength(effects)) }),
                  ],
    };
}
