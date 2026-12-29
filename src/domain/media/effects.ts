import { z } from 'zod';

/**
 * Effects that make an image unrecognizable, and decrease over time. Everything only depends on the position
 * in seconds and a random number, so that everyone sees the same without any further synchronization.
 */

export const MAX_EFFECT_SECONDS = 600;

const timing = {
    /** Seconds until it starts to decrease. Until then, it has its full strength. */
    offset: z.number().min(0).max(MAX_EFFECT_SECONDS),
    /** Seconds until it is gone. */
    length: z.number().positive().max(MAX_EFFECT_SECONDS),
    /** In percent, at the beginning. */
    strength: z.number().min(1).max(100),
};

export const PIECES = ['small', 'medium', 'large'] as const;
export const SPEEDS = ['slow', 'medium', 'fast'] as const;
export const SHAPES = ['spiral', 'zigzag', 'wobble', 'fisheye'] as const;
export const DIRECTIONS = ['left', 'right'] as const;
export const STRIPS = [8, 16, 32] as const;

export const effectSchema = z.discriminatedUnion('type', [
    z.object({ type: z.literal('pixelate'), ...timing }),
    z.object({ type: z.literal('desaturate'), ...timing }),
    z.object({ type: z.literal('blur'), ...timing }),
    z.object({ type: z.literal('puzzle'), ...timing, pieces: z.enum(PIECES) }),
    z.object({ type: z.literal('flashlight'), ...timing, speed: z.enum(SPEEDS) }),
    z.object({ type: z.literal('deform'), ...timing, shape: z.enum(SHAPES) }),
    z.object({ type: z.literal('rotate'), ...timing, direction: z.enum(DIRECTIONS) }),
    z.object({ type: z.literal('wiggle'), ...timing }),
    z.object({ type: z.literal('shredder'), ...timing, strips: z.literal(STRIPS) }),
]);
export const MAX_EFFECTS = 12;
export const effectsSchema = z.array(effectSchema).max(MAX_EFFECTS);
/** See `seedOf`. */
export const seedSchema = z.int().min(0).max(0xffffffff);

export type Effect = z.infer<typeof effectSchema>;
export type EffectType = Effect['type'];

const NEW = { offset: 0, length: 10, strength: 100 } as const;
/** The order of the list, with the values of a new one. */
export const NEW_EFFECTS: { [T in EffectType]: Extract<Effect, { type: T }> } = {
    pixelate: { type: 'pixelate', ...NEW },
    desaturate: { type: 'desaturate', ...NEW },
    blur: { type: 'blur', ...NEW },
    puzzle: { type: 'puzzle', ...NEW, pieces: 'medium' },
    flashlight: { type: 'flashlight', ...NEW, speed: 'medium' },
    deform: { type: 'deform', ...NEW, shape: 'spiral' },
    rotate: { type: 'rotate', ...NEW, direction: 'right' },
    wiggle: { type: 'wiggle', ...NEW },
    shredder: { type: 'shredder', ...NEW, strips: 16 },
};
/** Whether they look different with another random number. */
export function hasRandomness(effects: readonly Effect[]): boolean {
    return effects.some(({ type }) => type === 'puzzle' || type === 'flashlight' || type === 'shredder');
}
export const EFFECT_TYPES = Object.keys(NEW_EFFECTS) as EffectType[];

/** When the last effect is gone, in seconds. */
export function effectsLength(effects: readonly Effect[]): number {
    return Math.max(0, ...effects.map(({ offset, length }) => offset + length));
}

/** From 1 to 0, without the strength. */
function remainingPart({ offset, length }: Effect, position: number): number {
    return Math.min(1, Math.max(0, 1 - (position - offset) / length));
}

/** From 1 (100 %) to 0 (gone). */
export function strengthAt(effect: Effect, position: number): number {
    return (effect.strength / 100) * remainingPart(effect, position);
}

// ---- Randomness ----

/** A number for a text, e.g. so that every file has its own random order. */
export function seedOf(text: string): number {
    let hash = 2166136261;
    for (const character of text) hash = Math.imul(hash ^ (character.codePointAt(0) ?? 0), 16777619);
    return hash >>> 0;
}

/** Always returns the same numbers from 0 to 1 for the same seed (Mulberry32). */
function randomFrom(seed: number): () => number {
    let state = seed >>> 0;
    return () => {
        state = (state + 0x6d2b79f5) >>> 0;
        let value = Math.imul(state ^ (state >>> 15), state | 1);
        value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
        return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
    };
}

// ---- What an effect looks like at a certain time ----

/** In radians. Gets slower and ends exactly upright. */
function rotationAt(effect: Extract<Effect, { type: 'rotate' }>, position: number): number {
    const speed = (effect.strength / 100) * 2 * Math.PI;
    const waiting = Math.max(0, effect.offset - position);
    const left = effect.length * remainingPart(effect, position);
    const angle = speed * (waiting + left ** 2 / (2 * effect.length));
    return effect.direction === 'left' ? -angle : angle;
}

const WIGGLES_PER_SECOND = 0.6;

const secondsLeft = ({ offset, length }: Effect, position: number) => Math.max(0, offset + length - position);

function wiggleAt(effect: Effect, position: number): number {
    const phase = 2 * Math.PI * WIGGLES_PER_SECOND * secondsLeft(effect, position);
    return strengthAt(effect, position) * (Math.PI / 4) * Math.sin(phase);
}

const LIGHT_SPEEDS = { slow: 0.35, medium: 0.7, fast: 1.3 };

/** Center from 0 to 1, and the radius as a part of the width. */
function lightAt(
    effect: Extract<Effect, { type: 'flashlight' }>,
    position: number,
    seed: number,
    ratio: number,
) {
    const random = randomFrom(seed);
    const time = Math.max(0, position) * LIGHT_SPEEDS[effect.speed];
    // Towards the center at the end, as the whole image has to be visible then.
    const reach = 0.45 * remainingPart(effect, position);
    // Two waves that do not fit together never repeat visibly.
    const wander = () => {
        const [a, b] = [random(), random()];
        const [first, second] = [0.8 + 0.4 * random(), 1.9 + 0.6 * random()];
        const wave =
            0.65 * Math.sin(time * first + a * 2 * Math.PI) +
            0.35 * Math.sin(time * second + b * 2 * Math.PI);
        return 0.5 + reach * wave;
    };
    const [x, y] = [wander(), wander()];
    const strength = strengthAt(effect, position);
    // Large enough for the whole image, without its soft edge.
    const largest = (0.5 * Math.hypot(1, 1 / ratio)) / 0.86;
    return { x, y, radius: largest + (1 / 12 - largest) * strength };
}

const PIECES_IN_A_ROW = { small: 12, medium: 7, large: 4 };

export interface Pieces {
    columns: number;
    rows: number;
    /** Row by row: whether it is still covered. */
    covered: readonly boolean[];
    /** Whether the knob on the right side, or on the next side, points outwards. */
    knobs: readonly { right: boolean; next: boolean }[];
}

function piecesAt(
    effect: Extract<Effect, { type: 'puzzle' }>,
    position: number,
    seed: number,
    ratio: number,
): Pieces {
    const most = PIECES_IN_A_ROW[effect.pieces];
    const columns = Math.max(2, Math.round(ratio >= 1 ? most : most * ratio));
    const rows = Math.max(2, Math.round(ratio >= 1 ? most / ratio : most));
    const count = columns * rows;
    const random = randomFrom(seed);
    const order = Array.from({ length: count }, (_, index) => index);
    for (let last = count - 1; last > 0; last--) {
        const other = Math.floor(random() * (last + 1));
        [order[last], order[other]] = [order[other] ?? 0, order[last] ?? 0];
    }
    const coveredCount = Math.ceil(count * strengthAt(effect, position) - 1e-9);
    const stillCovered = new Set(order.slice(count - coveredCount));
    return {
        columns,
        rows,
        covered: Array.from({ length: count }, (_, index) => stillCovered.has(index)),
        knobs: Array.from({ length: count }, () => ({ right: random() < 0.5, next: random() < 0.5 })),
    };
}

/** For each strip, as a part of the height. */
function stripOffsetsAt(
    effect: Extract<Effect, { type: 'shredder' }>,
    position: number,
    seed: number,
): number[] {
    const random = randomFrom(seed);
    const strength = strengthAt(effect, position);
    return Array.from({ length: effect.strips }, () => {
        // Not too close to its place, otherwise some strips would be there from the beginning.
        const distance = 0.12 + 0.38 * random();
        return strength * (random() < 0.5 ? -distance : distance);
    });
}

/** Everything that is needed to draw an effect. */
export type EffectFrame = { strength: number } & (
    | { type: 'pixelate' | 'desaturate' | 'blur' }
    | { type: 'turn'; angle: number }
    | { type: 'puzzle'; pieces: Pieces }
    | { type: 'flashlight'; x: number; y: number; radius: number }
    | { type: 'deform'; shape: (typeof SHAPES)[number]; time: number }
    | { type: 'shredder'; offsets: readonly number[] }
);

/** All effects that are still visible, in the order they are applied. */
export function framesAt(
    effects: readonly Effect[],
    position: number,
    seed: number,
    /** Width divided by height. */
    ratio: number,
): EffectFrame[] {
    return effects.flatMap((effect, index): EffectFrame[] => {
        const strength = strengthAt(effect, position);
        if (strength <= 0) return [];
        // Two effects of the same kind should not look the same.
        const ownSeed = (seed + Math.imul(index, 0x9e3779b1)) >>> 0;
        switch (effect.type) {
            case 'pixelate':
            case 'desaturate':
            case 'blur':
                return [{ type: effect.type, strength }];
            case 'rotate':
                return [{ type: 'turn', strength, angle: rotationAt(effect, position) }];
            case 'wiggle':
                return [{ type: 'turn', strength, angle: wiggleAt(effect, position) }];
            case 'puzzle':
                return [{ type: 'puzzle', strength, pieces: piecesAt(effect, position, ownSeed, ratio) }];
            case 'flashlight':
                return [{ type: 'flashlight', strength, ...lightAt(effect, position, ownSeed, ratio) }];
            case 'deform':
                return [
                    { type: 'deform', strength, shape: effect.shape, time: secondsLeft(effect, position) },
                ];
            case 'shredder':
                return [{ type: 'shredder', strength, offsets: stripOffsetsAt(effect, position, ownSeed) }];
        }
    });
}
