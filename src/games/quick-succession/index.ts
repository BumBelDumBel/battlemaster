import { defineGame } from '@/presentation/gameModules/gameUi.ts';
import { RoundNameEditor } from '@/presentation/widgets/RoundNameEditor.tsx';
import { logic } from './logic/index.ts';
import type { Round } from './logic/schema.ts';
import { en } from './texts/en.ts';
import { HostBubble, PlayerBubble } from './ui/Bubbles.tsx';
import { DefaultsEditor, RoundEditor } from './ui/Editors.tsx';
import { HostRound } from './ui/HostRound.tsx';
import { KIND_LOOK } from './ui/kindLook.ts';
import { marksForHost, marksForPlayer, strikesOnTiles } from './ui/marks.ts';
import { playerMenu } from './ui/playerMenu.ts';
import { PlayerRound } from './ui/PlayerRound.tsx';
import { PoolEditor } from './ui/PoolEditor.tsx';
import { rules } from './ui/rules.ts';
import { InheritanceEditor } from './ui/SettingsFields.tsx';

export const quickSuccession = defineGame(logic, {
    texts: { en },
    rules,
    PlayerRound,
    HostRound,
    marksForPlayer,
    marksForHost,
    strikesForPlayer: strikesOnTiles,
    strikesForHost: strikesOnTiles,
    playerMenu,
    PlayerBubble,
    HostBubble,
    DefaultsEditor,
    InheritanceEditor,
    RoundEditor,
    PoolEditor,
    RoundNameEditor: RoundNameEditor<Round>,
    roundLook: ({ kind }) => KIND_LOOK[kind],
});
