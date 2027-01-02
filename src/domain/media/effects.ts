import { z } from 'zod';
import { chaosAt } from './chaos.ts';

/**
 * Effects that make an image or video unrecognizable, and decrease over time. Everything only depends on the position
 * in seconds and a random number, so that everyone sees the same without any further synchronization.
 */

export const MAX_EFFECT_SECONDS = 600;
export const MAX_CURVE = 100;
/** Slightly early. Otherwise, combined effects are hard until shortly before the end, and then easy at once. */
const STANDARD_CURVE = 30;

const timing = {
    /** Seconds until it starts to decrease. Until then, it has its full strength. */
    offset: z.number().min(0).max(MAX_EFFECT_SECONDS),
    /** Seconds until it is gone. */
    length: z.number().positive().max(MAX_EFFECT_SECONDS),
    /** In percent, at the beginning. */
    strength: z.number().min(1).max(100),
    /**
     * When it gets clearer: evenly (0), mostly at the beginning (up to 100), or mostly at the end (down to
     * -100). See `remainingPart`.
     */
    curve: z.number().min(-MAX_CURVE).max(MAX_CURVE).default(STANDARD_CURVE),
};

/** `whole` blocks always fit into the image, `smooth` ones shrink continuously and are cut off at the edges. */
export const BLOCKS = ['whole', 'smooth'] as const;
export const PIECE_SHAPES = ['jigsaw', 'square', 'triangle', 'hexagon'] as const;
export const PIECES = ['tiny', 'small', 'medium', 'large'] as const;
export const PATHS = ['random', 'lorenz', 'roessler'] as const;
export const SPEEDS = ['slow', 'medium', 'fast'] as const;
export const SHAPES = [
    'spiral',
    'zigzag',
    'zigzagHorizontal',
    'zigzagVertical',
    'wobble',
    'fisheye',
    'pinch',
] as const;
export const MOTIONS = ['rotateRight', 'rotateLeft', 'wiggle'] as const;
export const DIRECTIONS = ['vertical', 'horizontal'] as const;
export const STRIPS = [8, 16, 32, 48, 64] as const;
/** As in image editors, in their usual order. */
export const BLEND_MODES = [
    'normal',
    'darken',
    'multiply',
    'colorBurn',
    'linearBurn',
    'darkerColor',
    'lighten',
    'screen',
    'colorDodge',
    'linearDodge',
    'lighterColor',
    'overlay',
    'softLight',
    'hardLight',
    'vividLight',
    'linearLight',
    'pinLight',
    'hardMix',
    'difference',
    'exclusion',
    'negation',
    'subtract',
    'divide',
    'hue',
    'saturation',
    'color',
    'luminosity',
] as const;
export type BlendMode = (typeof BLEND_MODES)[number];

const effectUnion = z.discriminatedUnion('type', [
    z.object({
        type: z.literal('pixelate'),
        ...timing,
        blocks: z.enum(BLOCKS).default('whole'),
    }),
    z.object({ type: z.literal('desaturate'), ...timing }),
    z.object({ type: z.literal('blur'), ...timing }),
    z.object({
        type: z.literal('blend'),
        ...timing,
        mode: z.enum(BLEND_MODES),
        color: z.string().regex(/^#[0-9a-f]{6}$/i),
    }),
    z.object({
        type: z.literal('puzzle'),
        ...timing,
        shape: z.enum(PIECE_SHAPES).default('jigsaw'),
        pieces: z.enum(PIECES),
        /** Shows the borders between covered pieces. */
        outline: z.boolean().default(true),
    }),
    z.object({
        type: z.literal('flashlight'),
        ...timing,
        path: z.enum(PATHS).default('random'),
        speed: z.enum(SPEEDS),
    }),
    z.object({ type: z.literal('deform'), ...timing, shape: z.enum(SHAPES) }),
    z.object({ type: z.literal('move'), ...timing, motion: z.enum(MOTIONS) }),
    z.object({
        type: z.literal('shredder'),
        ...timing,
        /** Of the strips, and also in which direction they move. */
        direction: z.enum(DIRECTIONS).default('vertical'),
        strips: z.literal(STRIPS),
    }),
]);

/** Battles from before the release of the effects had two types instead of `move`. */
function convertOldMotion(data: unknown): unknown {
    if (typeof data !== 'object' || data === null || !('type' in data)) return data;
    if (data.type === 'wiggle') return { ...data, type: 'move', motion: 'wiggle' };
    if (data.type !== 'rotate') return data;
    const isLeft = 'direction' in data && data.direction === 'left';
    return { ...data, type: 'move', motion: isLeft ? 'rotateLeft' : 'rotateRight' };
}

export const effectSchema = z.preprocess(convertOldMotion, effectUnion);
export const MAX_EFFECTS = 12;
export const effectsSchema = z.array(effectSchema).max(MAX_EFFECTS);
/** See `seedOf`. */
export const seedSchema = z.int().min(0).max(0xffffffff);

export type Effect = z.infer<typeof effectUnion>;
export type EffectType = Effect['type'];
type EffectOf<T extends EffectType> = Extract<Effect, { type: T }>;

const NEW = { offset: 0, length: 30, strength: 100, curve: STANDARD_CURVE } as const;
/** The order of the list, with the values of a new one. */
export const NEW_EFFECTS: { [T in EffectType]: EffectOf<T> } = {
    // A bit later, as there is hardly anything left to recognize in the last third.
    pixelate: { type: 'pixelate', ...NEW, curve: -15, blocks: 'whole' },
    desaturate: { type: 'desaturate', ...NEW },
    blur: { type: 'blur', ...NEW },
    blend: { type: 'blend', ...NEW, mode: 'hardMix', color: '#808080' },
    puzzle: { type: 'puzzle', ...NEW, shape: 'jigsaw', pieces: 'medium', outline: true },
    flashlight: { type: 'flashlight', ...NEW, path: 'random', speed: 'medium' },
    deform: { type: 'deform', ...NEW, shape: 'spiral' },
    move: { type: 'move', ...NEW, motion: 'rotateRight' },
    shredder: { type: 'shredder', ...NEW, direction: 'vertical', strips: 16 },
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

/** When the host has removed the effects of a video, which can play on without them. */
export const removalSchema = z.object({
    /** Time of the host in milliseconds. */
    since: z.number(),
    /** How far the effects were at this time, in seconds. */
    position: z.number(),
});
export type Removal = z.infer<typeof removalSchema>;

/** The rest runs out within this time. */
export const REMOVAL_SECONDS = 1.5;

/** How far the effects of a video are. They follow its position, unless they were removed. */
export function effectsPosition(
    position: number,
    length: number,
    removal: Removal | undefined,
    now: number,
): number {
    if (!removal) return position;
    const part = Math.min(1, Math.max(0, (now - removal.since) / 1000 / REMOVAL_SECONDS));
    return Math.max(position, removal.position + part * (length - removal.position));
}

/** From 1 to 0. Always linear. */
function remainingTime({ offset, length }: Effect, position: number): number {
    return Math.min(1, Math.max(0, 1 - (position - offset) / length));
}

/** From 1/4 (late) over 1 (even) to 4 (early). */
const exponentOf = ({ curve }: Effect) => 4 ** (curve / MAX_CURVE);

/** From 1 to 0, without the strength. */
function remainingPart(effect: Effect, position: number): number {
    return remainingTime(effect, position) ** exponentOf(effect);
}

/** From 1 (100 %) to 0 (gone). See "How strong it looks" for what this means for each effect. */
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

// ---- How strong it looks ----
//
// Some things do not feel linear. Whether a pixelated face is recognized depends on the number of blocks, which
// would hardly change for a long time and then explode if their size decreased evenly. So they change by the
// same factor every second instead.

/** From `full` at a strength of 1 to `gone` at 0. */
function byFactor(full: number, gone: number, strength: number): number {
    return gone * (full / gone) ** strength;
}

/**
 * From 1 to 0 below a certain strength, so that the size of small remains reaches zero, which a factor alone
 * never does. Not for the opacity, as the original image would shine through.
 */
const shrinking = (strength: number, below: number) => Math.min(1, strength / below);

/** Not as pronounced, for bending the image. */
const eased = (strength: number) => strength ** 1.6;

// ---- What an effect looks like at a certain time ----

/** In radians. Gets slower and ends exactly upright. */
function rotationAt(effect: EffectOf<'move'>, position: number): number {
    const speed = (effect.strength / 100) * 2 * Math.PI;
    const waiting = Math.max(0, effect.offset - position);
    // The integral of the speed until the end, which decreases along the curve.
    const exponent = exponentOf(effect) + 1;
    const left = (effect.length * remainingTime(effect, position) ** exponent) / exponent;
    return speed * (waiting + left);
}

const WIGGLES_PER_SECOND = 0.6;

const secondsLeft = ({ offset, length }: Effect, position: number) => Math.max(0, offset + length - position);

function wiggleAt(effect: Effect, position: number): number {
    const phase = 2 * Math.PI * WIGGLES_PER_SECOND * secondsLeft(effect, position);
    return strengthAt(effect, position) * (Math.PI / 4) * Math.sin(phase);
}

function angleAt(effect: EffectOf<'move'>, position: number): number {
    if (effect.motion === 'wiggle') return wiggleAt(effect, position);
    const angle = rotationAt(effect, position);
    return effect.motion === 'rotateLeft' ? -angle : angle;
}

const LIGHT_SPEEDS = { slow: 0.35, medium: 0.7, fast: 1.3 };

/** Two waves for each axis that do not fit together never repeat visibly. From -1 to 1. */
function wanderAt(time: number, seed: number): [number, number] {
    const random = randomFrom(seed);
    const wander = () => {
        const [a, b] = [random(), random()];
        const [first, second] = [0.8 + 0.4 * random(), 1.9 + 0.6 * random()];
        return (
            0.65 * Math.sin(time * first + a * 2 * Math.PI) + 0.35 * Math.sin(time * second + b * 2 * Math.PI)
        );
    };
    return [wander(), wander()];
}

/** Parts of the width. */
const SMALLEST_LIGHT = 1 / 18;

/** Center from 0 to 1, and the radius as a part of the width. */
function lightAt(effect: EffectOf<'flashlight'>, position: number, seed: number, ratio: number) {
    const time = Math.max(0, position) * LIGHT_SPEEDS[effect.speed];
    const [x, y] = effect.path === 'random' ? wanderAt(time, seed) : chaosAt(effect.path, time, seed);
    // Towards the center at the end, as the whole image has to be visible then.
    const reach = 0.45 * remainingPart(effect, position);
    // Large enough for the whole image, without its soft edge.
    const largest = (0.5 * Math.hypot(1, 1 / ratio)) / 0.86;
    return {
        x: 0.5 + reach * x,
        y: 0.5 + reach * y,
        radius: byFactor(SMALLEST_LIGHT, largest, strengthAt(effect, position)),
    };
}

const PIECES_IN_A_ROW = { tiny: 20, small: 12, medium: 7, large: 4 };

export interface Pieces {
    shape: (typeof PIECE_SHAPES)[number];
    hasOutline: boolean;
    /** Of the table below. Depends on the shape, see `ownerOf` in the shader. */
    columns: number;
    rows: number;
    /** Row by row: whether it is still covered. */
    covered: readonly boolean[];
    /** Only for a jigsaw: whether the knob on the right side, or on the next side, points outwards. */
    knobs: readonly { right: boolean; next: boolean }[];
}

/** The height of an equilateral triangle, and the distance between rows of hexagons. */
const ROW_HEIGHT = Math.sqrt(3) / 2;

function gridOf(shape: Pieces['shape'], size: keyof typeof PIECES_IN_A_ROW, ratio: number) {
    // Two triangles are about as large as one of the other shapes.
    const most = PIECES_IN_A_ROW[size] * (shape === 'triangle' ? 0.75 : 1);
    const across = Math.max(2, Math.round(ratio >= 1 ? most : most * ratio));
    const height = shape === 'triangle' || shape === 'hexagon' ? ROW_HEIGHT : 1;
    const down = Math.max(2, Math.round((ratio >= 1 ? most / ratio : most) / height));
    switch (shape) {
        case 'triangle':
            // They point up and down alternately, with a half one at each end.
            return { columns: 2 * across + 1, rows: down };
        case 'hexagon':
            // The outer ones are cut in half.
            return { columns: across + 1, rows: down + 1 };
        default:
            return { columns: across, rows: down };
    }
}

function piecesAt(effect: EffectOf<'puzzle'>, position: number, seed: number, ratio: number): Pieces {
    const { shape } = effect;
    const { columns, rows } = gridOf(shape, effect.pieces, ratio);
    const count = columns * rows;
    const random = randomFrom(seed);
    // Every other row of hexagons is moved by a half, so it has one less.
    const order = Array.from({ length: count }, (_, index) => index).filter(
        (index) =>
            shape !== 'hexagon' || Math.floor(index / columns) % 2 === 0 || index % columns < columns - 1,
    );
    for (let last = order.length - 1; last > 0; last--) {
        const other = Math.floor(random() * (last + 1));
        [order[last], order[other]] = [order[other] ?? 0, order[last] ?? 0];
    }
    const coveredCount = Math.ceil(order.length * strengthAt(effect, position) - 1e-9);
    const stillCovered = new Set(order.slice(order.length - coveredCount));
    return {
        shape,
        hasOutline: effect.outline,
        columns,
        rows,
        covered: Array.from({ length: count }, (_, index) => stillCovered.has(index)),
        knobs: Array.from({ length: count }, () => ({ right: random() < 0.5, next: random() < 0.5 })),
    };
}

/** For each strip, as a part of the height (or width). */
function stripOffsetsAt(effect: EffectOf<'shredder'>, position: number, seed: number): number[] {
    const random = randomFrom(seed);
    const strength = strengthAt(effect, position);
    return Array.from({ length: effect.strips }, () => {
        // Not too close to its place, otherwise some strips would be there from the beginning. This is also
        // the case after a whole round, as whatever leaves on one side comes back on the other one.
        const distance = 0.24 + 0.64 * random();
        return strength * (random() < 0.5 ? -distance : distance);
    });
}

/** Everything that is needed to draw an effect. */
export type EffectFrame = { strength: number } & (
    | { type: 'desaturate' }
    /** How many blocks are next to each other. Without `rows`, they start in the center and can be cut off. */
    | { type: 'pixelate'; columns: number; rows: number | null }
    /** The radius is a part of the width. */
    | { type: 'blur'; radius: number }
    /** Red, green and blue from 0 to 1. */
    | { type: 'blend'; mode: BlendMode; color: readonly [number, number, number] }
    | { type: 'turn'; angle: number }
    | { type: 'puzzle'; pieces: Pieces }
    | { type: 'flashlight'; x: number; y: number; radius: number }
    | { type: 'deform'; shape: (typeof SHAPES)[number]; time: number }
    | { type: 'shredder'; isHorizontal: boolean; offsets: readonly number[] }
);

const FEWEST_BLOCKS = 4;
/** So fine that the change to the original is hardly visible. */
const MOST_BLOCKS = 400;
/** Of whole blocks. With every possible number, it would only flicker towards the end. */
const LEVELS = 26;

function blocksAt(effect: EffectOf<'pixelate'>, strength: number, ratio: number) {
    if (effect.blocks === 'smooth')
        return { columns: byFactor(FEWEST_BLOCKS, MOST_BLOCKS, strength), rows: null };
    // All levels last equally long, including the first and the last one.
    const level = Math.min(LEVELS - 1, Math.floor((1 - strength) * LEVELS + 1e-9));
    const columns = Math.round(byFactor(FEWEST_BLOCKS, MOST_BLOCKS, 1 - level / (LEVELS - 1)));
    // As square as possible.
    return { columns, rows: Math.max(1, Math.round(columns / ratio)) };
}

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
            case 'desaturate':
                return [{ type: 'desaturate', strength }];
            case 'pixelate':
                return [{ type: 'pixelate', strength, ...blocksAt(effect, strength, ratio) }];
            case 'blur': {
                const radius = byFactor(0.2, 0.01, strength) * shrinking(strength, 0.15);
                return [{ type: 'blur', strength, radius }];
            }
            case 'blend': {
                const code = parseInt(effect.color.slice(1), 16);
                const color = [(code >> 16) / 255, ((code >> 8) & 255) / 255, (code & 255) / 255] as const;
                return [{ type: 'blend', strength, mode: effect.mode, color }];
            }
            case 'move':
                return [{ type: 'turn', strength, angle: angleAt(effect, position) }];
            case 'puzzle':
                return [{ type: 'puzzle', strength, pieces: piecesAt(effect, position, ownSeed, ratio) }];
            case 'flashlight':
                return [{ type: 'flashlight', strength, ...lightAt(effect, position, ownSeed, ratio) }];
            case 'deform':
                return [
                    {
                        type: 'deform',
                        strength: eased(strength),
                        shape: effect.shape,
                        time: secondsLeft(effect, position),
                    },
                ];
            case 'shredder':
                return [
                    {
                        type: 'shredder',
                        strength,
                        isHorizontal: effect.direction === 'horizontal',
                        offsets: stripOffsetsAt(effect, position, ownSeed),
                    },
                ];
        }
    });
}
