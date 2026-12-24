import { z } from 'zod';
import { assetPathSchema, baseGameShape } from '@/domain/files/battleFile.ts';
import { isMeasured, isUnitOf, UNIT_TYPES } from '@/domain/numbers/units.ts';

/** Structure of the game.json, see docs/spec/file-formats.md. */

const questionPartSchema = z.discriminatedUnion('type', [
    z.object({ type: z.literal('text'), value: z.string() }),
    z.object({ type: z.enum(['image', 'video', 'audio']), value: assetPathSchema }),
]);

const answerTypeSchema = z.discriminatedUnion('type', [
    z.object({ type: z.literal('buzzer'), openAgain: z.boolean(), bannedAfterWrong: z.boolean() }),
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

const roundSchema = z
    .object({
        shortName: z.string().optional(),
        question: z.array(questionPartSchema),
        answerType: answerTypeSchema,
        /** Missing as long as the round is unfinished. */
        answer: z.union([z.string(), z.number()]).optional(),
        answerHint: z.string().optional(),
    })
    .refine(
        ({ answer, answerType }) =>
            answer === undefined || (typeof answer === 'number') === (answerType.type === 'estimation'),
        { path: ['answer'] },
    );

export const gameSchema = z.object({
    ...baseGameShape,
    defaults: z.object({ answerType: answerTypeSchema }),
    rounds: z.array(roundSchema),
});

export type QuestionPart = z.infer<typeof questionPartSchema>;
export type AnswerType = z.infer<typeof answerTypeSchema>;
export type EstimationType = Extract<AnswerType, { type: 'estimation' }>;
export type Round = z.infer<typeof roundSchema>;
export type Game = z.infer<typeof gameSchema>;
