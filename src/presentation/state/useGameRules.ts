import type { LoadedGame } from '@/application/battle/loadBattle.ts';
import { useGameText } from '../i18n/texts.ts';
import { useGameModule } from './services.ts';

/** What the type of a game says about itself before the first round. */
export function useAutomaticRules({ logic, game }: Pick<LoadedGame, 'logic' | 'game'>): string[] {
    const gameText = useGameText();
    const module = useGameModule(logic.type);
    return module?.ui.rules(game).map((rule) => gameText(logic.type, `rules.${rule}`)) ?? [];
}
