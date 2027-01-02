import type { en } from '../i18n/en.ts';
import { useTexts } from '../i18n/texts.ts';

/** Units for a dropdown, together with their full names. */
export function useUnitOptions(units: readonly string[]): { value: string; label: string }[] {
    const t = useTexts();
    return units.map((unit) => ({ value: unit, label: t(`units.${unit as keyof typeof en.units}`) }));
}
