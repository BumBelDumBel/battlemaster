import { defineGame } from '@/presentation/gameModules/gameUi.ts';
import { RoundNameEditor } from '@/presentation/widgets/RoundNameEditor.tsx';
import { logic } from './logic/index.ts';
import type { Round } from './logic/schema.ts';
import { en } from './texts/en.ts';
import { DefaultsEditor, RoundEditor } from './ui/Editors.tsx';
import { HostRound } from './ui/HostRound.tsx';
import { KIND_LOOK } from './ui/kindLook.ts';
import { marksForHost, marksForPlayer } from './ui/marks.ts';
import { PlayerRound } from './ui/PlayerRound.tsx';
import { rules } from './ui/rules.ts';
import { InheritanceEditor } from './ui/SettingsFields.tsx';

export const quickSuccession = defineGame(logic, {
    texts: { en },
    rules,
    PlayerRound,
    HostRound,
    marksForPlayer,
    marksForHost,
    DefaultsEditor,
    InheritanceEditor,
    RoundEditor,
    RoundNameEditor: RoundNameEditor<Round>,
    roundLook: ({ kind }) => KIND_LOOK[kind],
});
