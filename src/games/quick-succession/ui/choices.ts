import type { IconName } from '@/presentation/widgets/Icon.tsx';
import type { Choice } from '../logic/actions.ts';
import type { Solution } from '../logic/higherLower.ts';
import type { Round } from '../logic/schema.ts';
import { useGameTexts } from './texts.ts';

/** How the choices of "Higher Lower" look. */

export const SOLUTION_ICONS: Record<Solution, IconName> = { higher: 'up', lower: 'down', equal: 'equal' };

export const isRightChoice = (choice: Choice, solution: Solution) =>
    solution === 'equal' || choice === solution;

/** The names of both choices can be different in every round. */
export function useChoiceLabel(round: Round | undefined): (solution: Solution) => string {
    const t = useGameTexts();
    const own = round?.kind === 'higherLower' ? round : undefined;
    return (solution) => {
        if (solution === 'equal') return t('higherLower.equal');
        const label = solution === 'higher' ? own?.higherLabel : own?.lowerLabel;
        const isOwn = label !== undefined && label.trim() !== '';
        return isOwn ? label : t(`higherLower.${solution}`);
    };
}
