import { BLEND_MODES, type BlendMode } from '@/domain/media/effects.ts';

/** All effects in one shader. The texture coordinates start at the bottom left. */

export const EFFECT_NUMBERS = {
    none: 0,
    pixelate: 1,
    desaturate: 2,
    blur: 3,
    turn: 4,
    puzzle: 5,
    flashlight: 6,
    shredder: 7,
    spiral: 8,
    zigzag: 9,
    zigzagHorizontal: 10,
    zigzagVertical: 11,
    wobble: 12,
    fisheye: 13,
    pinch: 14,
    blend: 15,
} as const;

export const MAX_STRIPS = 64;

export const PIECE_SHAPE_NUMBERS = { jigsaw: 0, square: 1, triangle: 2, hexagon: 3 } as const;

/** `base` is the image and `top` the color, both from 0 to 1. Results outside of that are cut off. */
const BLEND_FORMULAS: Record<BlendMode, string> = {
    normal: 'top',
    darken: 'min(base, top)',
    multiply: 'base * top',
    colorBurn: 'burn(base, top)',
    linearBurn: 'base + top - 1.0',
    darkerColor: 'brightness(base) < brightness(top) ? base : top',
    lighten: 'max(base, top)',
    screen: '1.0 - (1.0 - base) * (1.0 - top)',
    colorDodge: 'dodge(base, top)',
    linearDodge: 'base + top',
    lighterColor: 'brightness(base) > brightness(top) ? base : top',
    overlay: 'hardLight(top, base)',
    softLight: 'softLight(base, top)',
    hardLight: 'hardLight(base, top)',
    vividLight: 'mix(burn(base, 2.0 * top), dodge(base, 2.0 * top - 1.0), step(0.5, top))',
    linearLight: 'base + 2.0 * top - 1.0',
    pinLight: 'mix(min(base, 2.0 * top), max(base, 2.0 * top - 1.0), step(0.5, top))',
    hardMix: 'step(1.0, base + top)',
    difference: 'abs(base - top)',
    exclusion: 'base + top - 2.0 * base * top',
    negation: '1.0 - abs(1.0 - base - top)',
    subtract: 'base - top',
    divide: 'base / max(top, vec3(0.001))',
    hue: 'withBrightness(withSaturation(top, saturation(base)), brightness(base))',
    saturation: 'withBrightness(withSaturation(base, saturation(top)), brightness(base))',
    color: 'withBrightness(top, brightness(base))',
    luminosity: 'withBrightness(base, brightness(top))',
};

export const VERTEX_SHADER = `#version 300 es
out vec2 uv;
void main() {
    // A single triangle that is larger than the screen.
    vec2 corner = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
    uv = corner;
    gl_Position = vec4(corner * 2.0 - 1.0, 0.0, 1.0);
}`;

export const FRAGMENT_SHADER = `#version 300 es
precision highp float;
precision highp int;

uniform sampler2D image;
/** One pixel for each piece: covered, knob on the right, knob above. */
uniform sampler2D pieces;
uniform int effect;
/** From 0 to 1. */
uniform float strength;
/** In pixels. */
uniform vec2 size;
uniform vec4 params;
uniform int mode;
uniform float offsets[${MAX_STRIPS}];

in vec2 uv;
out vec4 color;

const float PI = 3.14159265;
const vec4 COVER = vec4(0.055, 0.067, 0.11, 1.0);

/** The version of the image that has about as many pixels as the output. */
float sharpest() {
    return max(0.0, log2(float(textureSize(image, 0).x) / size.x));
}

/** Beyond the edge, the image continues mirrored. */
vec4 mirrored(vec2 at) {
    vec2 inner = abs(mod(at + 1.0, 2.0) - 1.0);
    return textureLod(image, inner, sharpest());
}

vec4 pixelate() {
    float block = max(1.0, size.x / params.x);
    vec2 at;
    if (params.y > 0.5) {
        at = (floor(uv * params.xy) + 0.5) / params.xy;
    } else {
        // From the center, so that the blocks shrink evenly to all sides.
        vec2 cell = floor((uv - 0.5) * size / block + 0.5);
        at = clamp(cell * block / size + 0.5, 0.5 / size, 1.0 - 0.5 / size);
    }
    // The smaller versions of the image contain the average color.
    vec4 average = textureLod(image, at, sharpest() + max(0.0, log2(block) - 0.5));
    return mix(textureLod(image, uv, sharpest()), average, strength);
}

vec4 blur() {
    float radius = params.x * size.x;
    if (radius < 0.5) return textureLod(image, uv, sharpest());
    // Coarse enough that there are no gaps between the samples.
    float level = sharpest() + max(0.0, log2(radius / 3.0));
    vec4 sum = vec4(0.0);
    float total = 0.0;
    const int TAPS = 40;
    for (int i = 0; i < TAPS; i++) {
        // Evenly distributed on a disc.
        float part = sqrt((float(i) + 0.5) / float(TAPS));
        float angle = float(i) * 2.39996323;
        float weight = exp(-3.0 * part * part);
        vec2 at = uv + vec2(cos(angle), sin(angle)) * part * radius / size;
        sum += textureLod(image, clamp(at, 0.0, 1.0), level) * weight;
        total += weight;
    }
    return sum / total;
}

vec4 turn() {
    float angle = params.x;
    vec2 at = (uv - 0.5) * size;
    at = vec2(cos(angle) * at.x - sin(angle) * at.y, sin(angle) * at.x + cos(angle) * at.y);
    at = at / size + 0.5;
    if (any(lessThan(at, vec2(0.0))) || any(greaterThan(at, vec2(1.0)))) return COVER;
    return textureLod(image, at, sharpest());
}

vec4 pieceAt(ivec2 cell) {
    return texelFetch(pieces, clamp(cell, ivec2(0), ivec2(params.xy) - 1), 0);
}

/** Whether the position belongs to a knob. x: along the edge from its center, y: away from it. */
bool isKnob(vec2 at) {
    bool isNeck = abs(at.x) < 0.075 && at.y > -0.01 && at.y < 0.12;
    return isNeck || distance(at, vec2(0.0, 0.155)) < 0.115;
}

ivec2 jigsawOwner(vec2 at) {
    vec2 grid = at * params.xy;
    ivec2 cell = clamp(ivec2(floor(grid)), ivec2(0), ivec2(params.xy) - 1);
    vec2 inner = grid - vec2(cell) - 0.5;
    ivec2 last = ivec2(params.xy) - 1;
    // The knobs of the neighbors that reach into this piece.
    if (cell.x > 0 && pieceAt(cell - ivec2(1, 0)).g > 0.5 && isKnob(vec2(inner.y, inner.x + 0.5))) {
        return cell - ivec2(1, 0);
    }
    if (cell.x < last.x && pieceAt(cell).g < 0.5 && isKnob(vec2(inner.y, 0.5 - inner.x))) {
        return cell + ivec2(1, 0);
    }
    if (cell.y > 0 && pieceAt(cell - ivec2(0, 1)).b > 0.5 && isKnob(vec2(inner.x, inner.y + 0.5))) {
        return cell - ivec2(0, 1);
    }
    if (cell.y < last.y && pieceAt(cell).b < 0.5 && isKnob(vec2(inner.x, 0.5 - inner.y))) {
        return cell + ivec2(0, 1);
    }
    return cell;
}

/** Each row has triangles that point up and down alternately, and starts with a half one. */
ivec2 triangleOwner(vec2 at) {
    float across = (params.x - 1.0) / 2.0;
    float y = at.y * params.y;
    float row = min(floor(y), params.y - 1.0);
    float height = y - row;
    if (mod(row, 2.0) > 0.5) height = 1.0 - height;
    float x = at.x * across;
    float column = min(floor(x), across - 1.0);
    float inner = x - column;
    float side = inner < height / 2.0 ? 0.0 : inner > 1.0 - height / 2.0 ? 2.0 : 1.0;
    return ivec2(int(2.0 * column + side), int(row));
}

/** The nearest center. Every other row is moved by a half. */
ivec2 hexagonOwner(vec2 at) {
    const float ROW = 0.8660254;
    vec2 point = vec2(at.x * (params.x - 1.0), at.y * (params.y - 1.0) * ROW);
    float first = floor(point.y / ROW);
    ivec2 nearest = ivec2(0);
    float best = 1000.0;
    for (float row = first; row < first + 1.5; row++) {
        float shift = mod(row, 2.0) * 0.5;
        float column = max(0.0, floor(point.x - shift + 0.5));
        float distance = length(point - vec2(column + shift, row * ROW));
        if (distance < best) {
            best = distance;
            nearest = ivec2(int(column), int(row));
        }
    }
    return nearest;
}

/** To which piece a position belongs. */
ivec2 ownerOf(vec2 at) {
    int shape = int(params.z);
    ivec2 last = ivec2(params.xy) - 1;
    if (shape == ${PIECE_SHAPE_NUMBERS.square}) return clamp(ivec2(floor(at * params.xy)), ivec2(0), last);
    if (shape == ${PIECE_SHAPE_NUMBERS.triangle}) return clamp(triangleOwner(at), ivec2(0), last);
    if (shape == ${PIECE_SHAPE_NUMBERS.hexagon}) return clamp(hexagonOwner(at), ivec2(0), last);
    return jigsawOwner(at);
}

vec4 puzzle() {
    ivec2 owner = ownerOf(uv);
    bool isCovered = pieceAt(owner).r > 0.5;
    vec2 pixel = max(1.0, size.x / 500.0) / size;
    bool isEdge = ownerOf(uv + vec2(pixel.x, 0.0)) != owner || ownerOf(uv + vec2(0.0, pixel.y)) != owner;
    if (!isCovered) return textureLod(image, uv, sharpest());
    return isEdge ? vec4(0.22, 0.26, 0.4, 1.0) : COVER;
}

vec4 flashlight() {
    // In parts of the width.
    vec2 at = (uv - params.xy) * vec2(1.0, size.y / size.x);
    float light = 1.0 - smoothstep(params.z * 0.86, params.z, length(at));
    return mix(vec4(0.0, 0.0, 0.0, 1.0), textureLod(image, uv, sharpest()), light);
}

vec4 shredder() {
    bool isHorizontal = params.y > 0.5;
    float across = isHorizontal ? uv.y : uv.x;
    float shift = offsets[clamp(int(across * params.x), 0, int(params.x) - 1)];
    vec2 at = isHorizontal ? vec2(fract(uv.x + shift), uv.y) : vec2(uv.x, fract(uv.y + shift));
    return textureLod(image, at, sharpest());
}

vec4 spiral() {
    vec2 at = (uv - 0.5) * size;
    float inner = max(0.0, 1.0 - length(at) / (0.62 * max(size.x, size.y)));
    float angle = strength * 5.0 * PI * inner * inner;
    at = vec2(cos(angle) * at.x - sin(angle) * at.y, sin(angle) * at.x + cos(angle) * at.y);
    return mirrored(at / size + 0.5);
}

/** The first part shifts to the left and right, the second one up and down. */
vec4 zigzag(vec2 amount) {
    vec2 wave = abs(fract(uv.yx * vec2(7.0, 5.0)) * 2.0 - 1.0) - 0.5;
    return mirrored(uv + strength * wave * amount);
}

vec4 wobble() {
    float time = params.x * 2.0;
    vec2 wave = vec2(
        sin(uv.y * 9.0 + time) + 0.6 * sin(uv.y * 17.0 - time * 1.3),
        sin(uv.x * 8.0 - time) + 0.6 * sin(uv.x * 15.0 + time * 1.2)
    );
    return mirrored(uv + strength * 0.13 * wave);
}

vec4 fisheye() {
    vec2 at = (uv - 0.5) * size;
    float largest = 0.5 * length(size);
    float distance = length(at) / largest;
    if (distance < 0.0001) return textureLod(image, uv, sharpest());
    at *= pow(distance, 3.5 * strength);
    return textureLod(image, at / size + 0.5, sharpest());
}

/** The opposite of a fisheye: the center is pulled together, and the edges are stretched. */
vec4 pinch() {
    vec2 at = (uv - 0.5) * size;
    float part = length(at) / (0.5 * length(size));
    if (part < 0.0001) return textureLod(image, uv, sharpest());
    at *= pow(part, 1.0 / (1.0 + 3.0 * strength) - 1.0);
    return mirrored(at / size + 0.5);
}

// ---- Blending with a color ----

float brightness(vec3 rgb) {
    return dot(rgb, vec3(0.3, 0.59, 0.11));
}

float saturation(vec3 rgb) {
    return max(max(rgb.r, rgb.g), rgb.b) - min(min(rgb.r, rgb.g), rgb.b);
}

/** Keeps the hue, also if the result would be too bright or too dark. */
vec3 withBrightness(vec3 rgb, float wanted) {
    rgb += wanted - brightness(rgb);
    float lowest = min(min(rgb.r, rgb.g), rgb.b);
    float highest = max(max(rgb.r, rgb.g), rgb.b);
    if (lowest < 0.0) rgb = wanted + (rgb - wanted) * wanted / (wanted - lowest);
    if (highest > 1.0) rgb = wanted + (rgb - wanted) * (1.0 - wanted) / (highest - wanted);
    return rgb;
}

vec3 withSaturation(vec3 rgb, float wanted) {
    float lowest = min(min(rgb.r, rgb.g), rgb.b);
    float range = saturation(rgb);
    return range > 0.0001 ? (rgb - lowest) / range * wanted : vec3(0.0);
}

vec3 burn(vec3 base, vec3 top) {
    return 1.0 - min(vec3(1.0), (1.0 - base) / max(top, vec3(0.0001)));
}

vec3 dodge(vec3 base, vec3 top) {
    return min(vec3(1.0), base / max(1.0 - top, vec3(0.0001)));
}

vec3 hardLight(vec3 base, vec3 top) {
    return mix(2.0 * base * top, 1.0 - 2.0 * (1.0 - base) * (1.0 - top), step(0.5, top));
}

vec3 softLight(vec3 base, vec3 top) {
    vec3 curve = mix(((16.0 * base - 12.0) * base + 4.0) * base, sqrt(base), step(0.25, base));
    vec3 darker = base - (1.0 - 2.0 * top) * base * (1.0 - base);
    return mix(darker, base + (2.0 * top - 1.0) * (curve - base), step(0.5, top));
}

vec3 blended(vec3 base, vec3 top) {
    switch (mode) {
${BLEND_MODES.map((name, index) => `        case ${index}: return ${BLEND_FORMULAS[name]};`).join('\n')}
        default: return base;
    }
}

vec4 blend() {
    vec4 pixel = textureLod(image, uv, sharpest());
    if (pixel.a < 0.001) return pixel;
    // The colors are stored multiplied by their opacity.
    vec3 base = clamp(pixel.rgb / pixel.a, 0.0, 1.0);
    vec3 result = clamp(blended(base, params.rgb), 0.0, 1.0);
    return vec4(mix(base, result, strength) * pixel.a, pixel.a);
}

void main() {
    if (effect == ${EFFECT_NUMBERS.pixelate}) color = pixelate();
    else if (effect == ${EFFECT_NUMBERS.desaturate}) {
        color = textureLod(image, uv, sharpest());
        color.rgb = mix(color.rgb, vec3(dot(color.rgb, vec3(0.2126, 0.7152, 0.0722))), strength);
    }
    else if (effect == ${EFFECT_NUMBERS.blur}) color = blur();
    else if (effect == ${EFFECT_NUMBERS.turn}) color = turn();
    else if (effect == ${EFFECT_NUMBERS.puzzle}) color = puzzle();
    else if (effect == ${EFFECT_NUMBERS.flashlight}) color = flashlight();
    else if (effect == ${EFFECT_NUMBERS.shredder}) color = shredder();
    else if (effect == ${EFFECT_NUMBERS.spiral}) color = spiral();
    else if (effect == ${EFFECT_NUMBERS.zigzag}) color = zigzag(vec2(0.4, 0.3));
    else if (effect == ${EFFECT_NUMBERS.zigzagHorizontal}) color = zigzag(vec2(0.5, 0.0));
    else if (effect == ${EFFECT_NUMBERS.zigzagVertical}) color = zigzag(vec2(0.0, 0.5));
    else if (effect == ${EFFECT_NUMBERS.wobble}) color = wobble();
    else if (effect == ${EFFECT_NUMBERS.fisheye}) color = fisheye();
    else if (effect == ${EFFECT_NUMBERS.pinch}) color = pinch();
    else if (effect == ${EFFECT_NUMBERS.blend}) color = blend();
    else color = textureLod(image, uv, sharpest());
}`;
