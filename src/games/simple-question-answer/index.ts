import { defineGame } from '@/presentation/gameModules/gameUi.ts';
import { logic } from './logic/index.ts';
import { en } from './texts/en.ts';
import { DefaultsEditor, RoundEditor } from './ui/Editors.tsx';
import { HostRound } from './ui/HostRound.tsx';
import { marksForHost, marksForPlayer } from './ui/marks.ts';
import { PlayerRound } from './ui/PlayerRound.tsx';

export const simpleQuestionAnswer = defineGame(logic, {
    texts: { en },
    PlayerRound,
    HostRound,
    marksForPlayer,
    marksForHost,
    DefaultsEditor,
    RoundEditor,
});
