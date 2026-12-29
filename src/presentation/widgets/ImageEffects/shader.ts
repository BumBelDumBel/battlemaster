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
    wobble: 10,
    fisheye: 11,
} as const;

export const MAX_STRIPS = 32;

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
    // The largest blocks are a quarter of the width.
    float block = max(1.0, strength * size.x / 4.0);
    // From the center, so that the blocks shrink evenly to all sides.
    vec2 cell = floor((uv - 0.5) * size / block + 0.5);
    vec2 at = clamp(cell * block / size + 0.5, 0.5 / size, 1.0 - 0.5 / size);
    // The smaller versions of the image contain the average color.
    return textureLod(image, at, sharpest() + max(0.0, log2(block) - 0.5));
}

vec4 blur() {
    float radius = strength * size.x * 0.2;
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

/** To which piece a position belongs. */
ivec2 ownerOf(vec2 at) {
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
    int strip = clamp(int(uv.x * params.x), 0, int(params.x) - 1);
    return textureLod(image, vec2(uv.x, fract(uv.y + offsets[strip])), sharpest());
}

vec4 spiral() {
    vec2 at = (uv - 0.5) * size;
    float inner = max(0.0, 1.0 - length(at) / (0.62 * max(size.x, size.y)));
    float angle = strength * 5.0 * PI * inner * inner;
    at = vec2(cos(angle) * at.x - sin(angle) * at.y, sin(angle) * at.x + cos(angle) * at.y);
    return mirrored(at / size + 0.5);
}

vec4 zigzag() {
    vec2 wave = abs(fract(uv.yx * vec2(7.0, 5.0)) * 2.0 - 1.0) - 0.5;
    return mirrored(uv + strength * wave * vec2(0.4, 0.3));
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
    else if (effect == ${EFFECT_NUMBERS.zigzag}) color = zigzag();
    else if (effect == ${EFFECT_NUMBERS.wobble}) color = wobble();
    else if (effect == ${EFFECT_NUMBERS.fisheye}) color = fisheye();
    else color = textureLod(image, uv, sharpest());
}`;
