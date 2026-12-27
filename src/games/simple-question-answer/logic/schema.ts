import { z } from 'zod';
import { assetPathSchema, baseGameShape } from '@/domain/files/battleFile.ts';
import { isMeasured, isUnitOf, UNIT_TYPES } from '@/domain/numbers/units.ts';

/** Structure of the game.json, see docs/spec/file-formats.md. */

const questionPartSchema = z.discriminatedUnion('type', [
    z.object({ type: z.literal('text'), value: z.string() }),
    z.object({ type: z.enum(['image', 'video', 'audio']), value: assetPathSchema }),
]);

const answerTypeSchema = z.discriminatedUnion('type', [
    z.object({
        type: z.literal('buzzer'),
        openAgain: z.boolean(),
        bannedAfterWrong: z.boolean(),
        /** The timer starts with every buzz. Off if it is missing. */
        autoStartTimer: z.boolean().optional(),
    }),
    z.object({ type: z.literal('input') }),
    z
        .object({
            type: z.literal('estimation'),
            unitType: z.enum(UNIT_TYPES),
            unit: z.string().optional(),
        })
        .refine(({ unitType, unit }) => !isMeasured(unitType) || isUnitOf(unitType, unit), {
            path: ['unit'],
        }),
]);

/** Everything about the answer, for rounds as well as for the defaults. */
const answeringShape = {
    answerType: answerTypeSchema,
    /** Missing as long as the round is unfinished. */
    answer: z.union([z.string(), z.number()]).optional(),
    answerHint: z.string().optional(),
};
export type Answering = z.infer<z.ZodObject<typeof answeringShape>>;

function hasFittingAnswer({ answer, answerType }: Answering): boolean {
    return answer === undefined || (typeof answer === 'number') === (answerType.type === 'estimation');
}

const roundSchema = z
    .object({
        shortName: z.string().optional(),
        question: z.array(questionPartSchema),
        ...answeringShape,
    })
    .refine(hasFittingAnswer, { path: ['answer'] });

const defaultsSchema = z
    .object({ question: z.string().optional(), ...answeringShape })
    .refine(hasFittingAnswer, { path: ['answer'] });

export const gameSchema = z.object({
    ...baseGameShape,
    defaults: defaultsSchema,
    rounds: z.array(roundSchema),
});

export type QuestionPart = z.infer<typeof questionPartSchema>;
export type MediaPart = Exclude<QuestionPart, { type: 'text' }>;
export type AnswerType = z.infer<typeof answerTypeSchema>;
export type EstimationType = Extract<AnswerType, { type: 'estimation' }>;
export type Round = z.infer<typeof roundSchema>;
export type Game = z.infer<typeof gameSchema>;
