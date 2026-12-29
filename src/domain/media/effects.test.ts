import { describe, expect, it } from 'vitest';
import { effectsLength, framesAt, NEW_EFFECTS, seedOf, strengthAt, type Effect } from './effects.ts';

const frame = (effect: Effect, position: number, seed = 1, ratio = 1.5) =>
    framesAt([effect], position, seed, ratio)[0];

describe('effects', () => {
    it('have their full strength until the offset, and then decrease linearly', () => {
        const effect: Effect = { type: 'blur', offset: 5, length: 10, strength: 80 };
        const at = (position: number) => strengthAt(effect, position);
        expect([0, 5, 10, 15, 20].map(at)).toEqual([0.8, 0.8, 0.4, 0, 0]);
        expect(effectsLength([effect, NEW_EFFECTS.puzzle])).toBe(15);
        expect(effectsLength([])).toBe(0);
    });

    it('keep their order, and are left out as soon as they are gone', () => {
        const effects = [NEW_EFFECTS.blur, { ...NEW_EFFECTS.pixelate, length: 5 }, NEW_EFFECTS.wiggle];
        expect(framesAt(effects, 1, 1, 1).map(({ type }) => type)).toEqual(['blur', 'pixelate', 'turn']);
        expect(framesAt(effects, 5, 1, 1).map(({ type }) => type)).toEqual(['blur', 'turn']);
        expect(framesAt(effects, 10, 1, 1)).toEqual([]);
    });

    it('rotate slower and slower, and end upright', () => {
        const angle = (position: number) => {
            const found = frame({ ...NEW_EFFECTS.rotate, offset: 2 }, position);
            return found?.type === 'turn' ? found.angle : 0;
        };
        const speeds = [0, 1, 2, 5, 8, 11.8].map((at) => (angle(at) - angle(at + 0.1)) / 0.1 / (2 * Math.PI));
        // One turn per second while waiting.
        expect(speeds[0]).toBeCloseTo(1);
        expect(speeds[1]).toBeCloseTo(1);
        for (let i = 2; i < speeds.length; i++) expect(speeds[i]).toBeLessThan(speeds[i - 1]!);
        expect(angle(11.999)).toBeCloseTo(0, 4);
    });

    it('uncover one piece after the other, and never cover one again', () => {
        const covered = (position: number) => {
            const found = frame(NEW_EFFECTS.puzzle, position);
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
