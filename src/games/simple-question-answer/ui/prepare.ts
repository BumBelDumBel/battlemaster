import { prepareMap } from '@/presentation/widgets/WorldMap/WorldMap.tsx';
import type { Game } from '../logic/schema.ts';

/** Maps are large, so they are only loaded for games that have one. */
export async function prepare({ rounds }: Game): Promise<void> {
    const looks = rounds.flatMap(({ answerType }) => (answerType.type === 'map' ? [answerType.look] : []));
    await Promise.all([...new Set(looks)].map(prepareMap));
}
