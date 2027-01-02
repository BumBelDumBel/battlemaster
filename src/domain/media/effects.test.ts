import { describe, expect, it } from 'vitest';
import {
    effectSchema,
    effectsLength,
    effectsPosition,
    PIECE_SHAPES,
    framesAt,
    NEW_EFFECTS as STANDARD_EFFECTS,
    strengthAt,
    type Effect,
} from './effects.ts';
import { seedOf } from '../random.ts';

/** All with a length of 10 seconds, which is easier to calculate with. */
const NEW_EFFECTS = Object.fromEntries(
    Object.entries(STANDARD_EFFECTS).map(([type, effect]) => [type, { ...effect, length: 10 }]),
) as typeof STANDARD_EFFECTS;

const frame = (effect: Effect, position: number, seed = 1, ratio = 1.5) =>
    framesAt([effect], position, seed, ratio)[0];

describe('effects', () => {
    it('have their full strength until the offset, and then decrease linearly', () => {
        const effect: Effect = { type: 'blur', offset: 5, length: 10, strength: 80, curve: 0 };
        const at = (position: number) => strengthAt(effect, position);
        expect([0, 5, 10, 15, 20].map(at)).toEqual([0.8, 0.8, 0.4, 0, 0]);
        expect(effectsLength([effect, NEW_EFFECTS.puzzle])).toBe(15);
        expect(effectsLength([])).toBe(0);
    });

    it('get clearer earlier or later with a curve, but start and end at the same time', () => {
        const at = (curve: number) =>
            [0, 5, 10].map((position) => strengthAt({ ...NEW_EFFECTS.blur, curve }, position));
        expect(at(100)).toEqual([1, 0.0625, 0]);
        expect(at(0)).toEqual([1, 0.5, 0]);
        expect(at(-100)[1]).toBeCloseTo(0.841);
    });

    it('fit whole blocks into the image, as square as possible', () => {
        for (const ratio of [0.5, 1.5, 1.78]) {
            for (let position = 0; position < 10; position += 0.5) {
                const found = frame(NEW_EFFECTS.pixelate, position, 1, ratio);
                if (found?.type !== 'pixelate' || found.rows === null) throw new Error('No whole blocks');
                expect(Number.isInteger(found.columns) && Number.isInteger(found.rows)).toBe(true);
                expect(Math.abs((ratio * found.rows) / found.columns - 1)).toBeLessThan(0.35);
            }
        }
    });

    it('have blocks that shrink steadily until the end, with any curve', () => {
        for (const curve of [-100, 0, 100]) {
            const columnsAt = (blocks: 'whole' | 'smooth', position: number) => {
                const found = frame({ ...NEW_EFFECTS.pixelate, curve, blocks }, position);
                return found?.type === 'pixelate' ? found.columns : NaN;
            };
            const effect = { ...NEW_EFFECTS.pixelate, curve };
            for (let position = 0; position < 10; position += 0.1) {
                // Only the strength decides, without a faster part at the end.
                const steady = 4 * 100 ** (1 - strengthAt(effect, position));
                expect(columnsAt('smooth', position)).toBeCloseTo(steady);
                expect(Math.abs(Math.log(columnsAt('whole', position) / steady))).toBeLessThan(0.25);
            }
            expect(columnsAt('whole', 0)).toBe(4);
            expect(columnsAt('whole', 9.9999999)).toBe(400);
        }
    });

    it('keep their order, and are left out as soon as they are gone', () => {
        const effects = [NEW_EFFECTS.blur, { ...NEW_EFFECTS.pixelate, length: 5 }, NEW_EFFECTS.move];
        expect(framesAt(effects, 1, 1, 1).map(({ type }) => type)).toEqual(['blur', 'pixelate', 'turn']);
        expect(framesAt(effects, 5, 1, 1).map(({ type }) => type)).toEqual(['blur', 'turn']);
        expect(framesAt(effects, 10, 1, 1)).toEqual([]);
    });

    it('rotate slower and slower, and end upright with any curve', () => {
        for (const curve of [-60, 0, 60]) {
            const angle = (position: number) => {
                const found = frame({ ...NEW_EFFECTS.move, offset: 2, curve }, position);
                return found?.type === 'turn' ? found.angle : 0;
            };
            const speeds = [0, 1, 2, 5, 8, 11.8].map(
                (at) => (angle(at) - angle(at + 0.1)) / 0.1 / (2 * Math.PI),
            );
            // One turn per second while waiting.
            expect(speeds[0]).toBeCloseTo(1);
            expect(speeds[1]).toBeCloseTo(1);
            for (let i = 2; i < speeds.length; i++) expect(speeds[i]).toBeLessThan(speeds[i - 1]!);
            expect(angle(11.999)).toBeCloseTo(0, 3);
        }
    });

    it('uncover one piece after the other, and never cover one again', () => {
        const covered = (position: number) => {
            const found = frame({ ...NEW_EFFECTS.puzzle, curve: 0 }, position);
            return found?.type === 'puzzle' ? found.pieces.covered : [];
        };
        const count = covered(0).length;
        expect(covered(0).every(Boolean)).toBe(true);
        expect(covered(5).filter(Boolean)).toHaveLength(Math.ceil(count / 2));
        for (let position = 0.5; position < 10; position += 0.5) {
            const before = covered(position - 0.5);
            expect(covered(position).every((isCovered, index) => !isCovered || before[index])).toBe(true);
        }
    });

    it('get clearer by the same factor every second, if a linear change would not feel linear', () => {
        const columns = (blocks: 'whole' | 'smooth') =>
            [0, 2.5, 5, 7.5].map((position) => {
                const found = frame({ ...NEW_EFFECTS.pixelate, curve: 0, blocks }, position);
                return found?.type === 'pixelate' ? Math.round(found.columns) : 0;
            });
        expect(columns('smooth')).toEqual([4, 13, 40, 126]);
        expect(columns('whole')).toEqual([4, 12, 44, 132]);
        const radius = (position: number) => {
            const found = frame({ ...NEW_EFFECTS.blur, curve: 0 }, position);
            return found?.type === 'blur' ? found.radius : 0;
        };
        expect(radius(0)).toBeCloseTo(0.2);
        expect(radius(2) / radius(4)).toBeCloseTo(radius(4) / radius(6));
        expect(radius(9.999)).toBeCloseTo(0, 4);
    });

    it('cover every visible piece of any shape at the beginning, and none at the end', () => {
        for (const shape of PIECE_SHAPES) {
            for (const ratio of [0.4, 1, 1.78]) {
                const coveredAt = (position: number) => {
                    const found = frame({ ...NEW_EFFECTS.puzzle, shape, pieces: 'tiny' }, position, 1, ratio);
                    if (found?.type !== 'puzzle') return 0;
                    const { columns, rows, covered } = found.pieces;
                    expect(covered).toHaveLength(columns * rows);
                    return covered.filter(Boolean).length / covered.length;
                };
                // Hexagons have some that are outside of the image.
                expect(coveredAt(0)).toBeGreaterThan(shape === 'hexagon' ? 0.9 : 0.999);
                expect(coveredAt(9.99)).toBeLessThan(0.02);
            }
        }
    });

    it('light up the image on chaotic paths, which stay inside', () => {
        for (const path of ['lorenz', 'roessler'] as const) {
            const effect = { ...NEW_EFFECTS.flashlight, path, speed: 'fast', length: 600 } as const;
            const at = (position: number, seed = 1) => {
                const found = frame(effect, position, seed);
                if (found?.type !== 'flashlight') throw new Error('No light');
                return [found.x, found.y] as const;
            };
            // In any order, as everyone might start at another time.
            const late = at(300);
            const points = Array.from({ length: 200 }, (_, index) => at(index / 4));
            expect(at(300)).toEqual(late);
            expect(at(300, 2)).not.toEqual(late);
            for (const value of points.flat()) {
                expect(value).toBeGreaterThanOrEqual(0.05);
                expect(value).toBeLessThanOrEqual(0.95);
            }
            for (const axis of [0, 1] as const) {
                const values = points.map((point) => point[axis]);
                expect(Math.max(...values) - Math.min(...values)).toBeGreaterThan(0.5);
            }
        }
    });

    it('still reads the types that have become movements', () => {
        const { type: _type, motion: _motion, ...timing } = NEW_EFFECTS.move;
        const read = (data: object) => effectSchema.parse({ ...timing, ...data });
        expect(read({ type: 'rotate', direction: 'left' })).toEqual({
            ...NEW_EFFECTS.move,
            motion: 'rotateLeft',
        });
        expect(read({ type: 'wiggle' })).toEqual({ ...NEW_EFFECTS.move, motion: 'wiggle' });
    });

    it('look the same for everyone with the same seed only', () => {
        for (const type of ['puzzle', 'flashlight', 'shredder'] as const) {
            const effect = NEW_EFFECTS[type];
            expect(frame(effect, 3, 7)).toEqual(frame(effect, 3, 7));
            expect(frame(effect, 3, 7)).not.toEqual(frame(effect, 3, 8));
        }
        expect(seedOf('a.png')).not.toBe(seedOf('b.png'));
    });

    it('light up the whole image at the end, and stay inside of it', () => {
        for (let position = 0; position < 10; position += 0.25) {
            const light = frame(NEW_EFFECTS.flashlight, position);
            if (light?.type !== 'flashlight') throw new Error('No light');
            expect(Math.min(light.x, light.y)).toBeGreaterThanOrEqual(0);
            expect(Math.max(light.x, light.y)).toBeLessThanOrEqual(1);
        }
        expect(frame(NEW_EFFECTS.flashlight, 9.999)).toMatchObject({
            radius: expect.closeTo(0.7, 1) as number,
        });
    });
});

describe('removing the effects of a video', () => {
    it('lets them run out within 1.5 seconds, no matter whether the video plays', () => {
        const removal = { since: 1000, position: 4 };
        const at = (position: number, now: number) => effectsPosition(position, 10, removal, now);
        expect(effectsPosition(4, 10, undefined, 9999)).toBe(4);
        expect(at(4, 1000)).toBe(4);
        expect(at(4, 1750)).toBe(7);
        expect(at(4, 2500)).toBe(10);
        // They do not come back if the video starts again.
        expect(at(0, 60_000)).toBe(10);
        expect(at(20, 1500)).toBe(20);
    });
});
