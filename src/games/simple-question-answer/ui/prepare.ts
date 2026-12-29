import { prepareMap } from '@/presentation/widgets/WorldMap/WorldMap.tsx';
import { getEffectRenderer } from '@/presentation/widgets/ImageEffects/EffectRenderer.ts';
import { effectsOf } from '../logic/media.ts';
import type { Game } from '../logic/schema.ts';

/** Maps are large, so they are only loaded for games that have one. */
export async function prepare(game: Game): Promise<void> {
    const { rounds } = game;
    const looks = rounds.flatMap(({ answerType }) => (answerType.type === 'map' ? [answerType.look] : []));
    // Fails if the browser cannot draw them.
    if (rounds.some(({ question }) => question.some((part) => effectsOf(game, part).length > 0))) {
        getEffectRenderer();
    }
    await Promise.all([...new Set(looks)].map(prepareMap));
}
