import { defineGame } from '@/presentation/gameModules/gameUi.ts';
import { logic } from './logic/index.ts';
import type { Round } from './logic/schema.ts';
import { en } from './texts/en.ts';
import { RoundNameEditor } from '@/presentation/widgets/RoundNameEditor.tsx';
import { DefaultsEditor, RoundEditor } from './ui/Editors.tsx';
import { HostBubble, PlayerBubble } from './ui/Bubbles.tsx';
import { pointDots } from '@/presentation/widgets/pointDots.ts';
import { RoundsFromMedia } from './ui/RoundsFromMedia.tsx';
import { prepare } from './ui/prepare.ts';
import { rules } from './ui/rules.ts';
import { InheritanceEditor } from './ui/InheritanceEditor.tsx';
import { ANSWER_TYPE_LOOK } from './ui/answerTypeLook.ts';
import { HostRound } from './ui/HostRound.tsx';
import { marksForHost, marksForPlayer } from './ui/marks.ts';
import { playerMenu } from './ui/playerMenu.ts';
import { PlayerRound } from './ui/PlayerRound.tsx';

export const simpleQuestionAnswer = defineGame(logic, {
    texts: { en },
    prepare,
    rules,
    PlayerRound,
    HostRound,
    marksForPlayer,
    marksForHost,
    PlayerBubble,
    HostBubble,
    playerMenu,
    pointDots,
    DefaultsEditor,
    InheritanceEditor,
    RoundEditor,
    RoundNameEditor: RoundNameEditor<Round>,
    roundLook: ({ answerType }) => ANSWER_TYPE_LOOK[answerType.type],
    RoundsFromMedia,
});
