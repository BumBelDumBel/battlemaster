import { defineGame } from '@/presentation/gameModules/gameUi.ts';
import { pointDots } from '@/presentation/widgets/pointDots.ts';
import { RoundNameEditor } from '@/presentation/widgets/RoundNameEditor.tsx';
import { logic } from './logic/index.ts';
import type { Round } from './logic/schema.ts';
import { en } from './texts/en.ts';
import { DefaultsEditor, RoundEditor } from './ui/Editors.tsx';
import { HostRound } from './ui/HostRound.tsx';
import { InheritanceEditor } from './ui/InheritanceEditor.tsx';
import { KIND_LOOK } from './ui/kindLook.ts';
import { marksForHost, marksForPlayer, strikesOnTiles } from './ui/marks.ts';
import { playerMenu } from './ui/playerMenu.ts';
import { PlayerRound } from './ui/PlayerRound.tsx';
import { rules } from './ui/rules.ts';

export const takingTurns = defineGame(logic, {
    texts: { en },
    rules,
    PlayerRound,
    HostRound,
    marksForPlayer,
    marksForHost,
    strikesForPlayer: strikesOnTiles,
    strikesForHost: strikesOnTiles,
    // All items in a single column need the whole height.
    usesCenter: ({ rounds }, roundIndex) => rounds[roundIndex]?.kind === 'sort',
    playerMenu,
    pointDots,
    DefaultsEditor,
    InheritanceEditor,
    RoundEditor,
    RoundNameEditor: RoundNameEditor<Round>,
    roundLook: ({ kind }) => KIND_LOOK[kind],
});
