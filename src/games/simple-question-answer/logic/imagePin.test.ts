import { describe, expect, it } from 'vitest';
import type { GameEvent, RoundContext } from '@/application/gameModules/gameLogic.ts';
import type { SpotTarget } from '@/domain/geo/flat.ts';
import { createGame, createRoundFromMedia, findProblems, listAssets } from './editing.ts';
import { logic } from './index.ts';
import { rankAnswers } from './judging.ts';
import { totalPoints, type HostAction, type PlayerAction, type RoundState } from './round.ts';
import { gameSchema, type Game, type ImagePinType } from './schema.ts';

type Event = GameEvent<PlayerAction, HostAction>;
const host = (action: HostAction): Event => ({ from: 'host', action });
const pin = (playerId: string, x: number, y: number): Event => ({
    from: 'player',
    playerId,
    action: { type: 'answer', answer: { x, y } },
});

const TYPE: ImagePinType = { type: 'imagePin', image: 'city.png', ratio: 2 };
const CIRCLE: SpotTarget = { type: 'point', x: 0.5, y: 0.5, radius: 0.1, name: 'Tower' };

function contextFor(answer: SpotTarget | undefined, changes: Partial<ImagePinType> = {}): RoundContext<Game> {
    return {
        game: {
            ...createGame('Game'),
            rounds: [
                {
                    question: [{ type: 'text', value: 'Where is the tower?' }],
                    answerType: { ...TYPE, ...changes },
                    ...(answer && { answer }),
                },
            ],
        },
        roundIndex: 0,
        players: ['a', 'b'].map((id) => ({ id, connected: true })),
        now: 0,
        roundPoints: {},
        moduleState: null,
    };
}

const play = (context: RoundContext<Game>, ...events: Event[]): RoundState =>
    events.reduce((state, event) => logic.reduce(state, event, context), logic.startRound(context));
const codesOf = (context: RoundContext<Game>) => findProblems(context.game).map(({ code }) => code);

describe('a pin on a picture', () => {
    it('is measured in percent of the longer side', () => {
        const round = contextFor(CIRCLE).game.rounds[0];
        if (!round) throw new Error('There is no round');
        const distanceOf = (x: number, y: number) => rankAnswers(round, { a: { x, y } })[0]?.difference;
        expect(distanceOf(0.8, 0.5)).toBeCloseTo(20);
        // The picture is half as high as wide.
        expect(distanceOf(0.5, 0.9)).toBeCloseTo(10);
        expect(distanceOf(0.52, 0.55)).toBe(0);
    });

    it('gives points to the closest one, and a bonus for a hit', () => {
        const context = contextFor(CIRCLE, { points: { strategy: 'closest', closest: 1, bonus: 2 } });
        const missed = play(
            context,
            pin('a', 0.9, 0.5),
            pin('b', 0.1, 0.1),
            host({ type: 'closeAnswering' }),
        );
        const solved = logic.reduce(missed, host({ type: 'showSolution' }), context);
        expect(solved.step).toBe('finished');
        expect(totalPoints(solved)).toEqual({ a: 1 });
        const hit = play(
            context,
            pin('a', 0.5, 0.5),
            pin('b', 0.55, 0.5),
            host({ type: 'closeAnswering' }),
            host({ type: 'showSolution' }),
        );
        expect(totalPoints(hit)).toEqual({ a: 3, b: 3 });
    });

    it('is refused outside of the picture or for other types', () => {
        expect(logic.playerActionSchema.safeParse({ type: 'answer', answer: { x: 1.1, y: 0 } }).success).toBe(
            false,
        );
        const context = contextFor(CIRCLE);
        const state = play(context, {
            from: 'player',
            playerId: 'a',
            action: { type: 'answer', answer: { lat: 1, lng: 1 } },
        });
        expect(state.answers).toEqual({});
    });

    it('does not tell players the solution too early', () => {
        const context = contextFor(CIRCLE);
        const state = play(context, pin('b', 0.1, 0.1));
        const view = logic.viewFor(state, 'a', context);
        expect(view.solution).toBeNull();
        expect(view.shown).toEqual({});
    });
});

describe('editing a picture with pins', () => {
    it('finds everything that is missing', () => {
        expect(codesOf(contextFor(CIRCLE))).toEqual([]);
        expect(codesOf(contextFor(undefined))).toContain('answerMissing');
        const { image: _image, ...withoutImage } = TYPE;
        const context = contextFor(CIRCLE);
        const [round] = context.game.rounds;
        if (!round) throw new Error('There is no round');
        const game = { ...context.game, rounds: [{ ...round, answerType: withoutImage }] };
        expect(findProblems(game).map(({ code }) => code)).toContain('pinImageMissing');
        expect(codesOf(contextFor({ ...CIRCLE, radius: 0.0001 }))).toContain('areaTooSmall');
        const bonus = { points: { strategy: 'closest' as const, closest: 1, bonus: 1 } };
        expect(codesOf(contextFor({ type: 'point', x: 0, y: 0 }, bonus))).toContain('bonusWithoutRadius');
    });

    it('keeps both pictures in the file', () => {
        const { game } = contextFor(CIRCLE, { solutionImage: 'answer.png' });
        expect(gameSchema.parse(JSON.parse(JSON.stringify(game)))).toEqual(game);
        expect(listAssets(game)).toEqual(expect.arrayContaining(['city.png', 'answer.png']));
    });

    it('uses the chosen picture for a round from media', () => {
        const round = createRoundFromMedia(
            {
                question: 'Where is %title%?',
                answerType: { type: 'imagePin' },
                answer: '',
                answerHint: '',
                shortName: '',
            },
            'city.png',
            { type: 'image', value: 'city.png' },
            1.5,
        );
        expect(round.answerType).toEqual({ type: 'imagePin', image: 'city.png', ratio: 1.5 });
        expect(round.question.map(({ type }) => type)).toEqual(['text']);
    });
});
