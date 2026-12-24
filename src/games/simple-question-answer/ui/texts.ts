import { createTextsHook } from '@/presentation/i18n/texts.ts';
import { GAME_TYPE } from '../logic/index.ts';
import type { en } from '../texts/en.ts';

export const useGameTexts = createTextsHook<typeof en>(GAME_TYPE);
