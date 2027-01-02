import type { GameModule } from '@/presentation/gameModules/gameUi.ts';
import { simpleQuestionAnswer } from './simple-question-answer/index.ts';
import { quickSuccession } from './quick-succession/index.ts';
import { takingTurns } from './taking-turns/index.ts';

/** All types of games. This is the only place that has to be changed for a new one. */
export const gameModules: readonly GameModule[] = [simpleQuestionAnswer, takingTurns, quickSuccession];
