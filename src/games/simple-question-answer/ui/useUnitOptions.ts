import type { en } from '../texts/en.ts';
import { useGameTexts } from './texts.ts';

/** Units for a dropdown, together with their full names. */
export function useUnitOptions(units: readonly string[]): { value: string; label: string }[] {
    const t = useGameTexts();
    return units.map((unit) => ({ value: unit, label: t(`units.${unit as keyof typeof en.units}`) }));
}
