import { BLEND_MODES, type EffectFrame } from '@/domain/media/effects.ts';
import { EFFECT_NUMBERS, FRAGMENT_SHADER, PIECE_SHAPE_NUMBERS, VERTEX_SHADER } from './shader.ts';

/** Larger ones are not visible on a usual screen, but take much longer. */
export const MAX_IMAGE_SIZE = 2048;

/** An image is only copied to the graphics card once, a video for every picture that is drawn. */
export type EffectSource = HTMLCanvasElement | HTMLVideoElement;

/** In pixels. Zero as long as nothing of a video was loaded. */
export function sizeOf(source: EffectSource): { width: number; height: number } {
    return source instanceof HTMLVideoElement
        ? { width: source.videoWidth, height: source.videoHeight }
        : source;
}

const UNIFORMS = ['image', 'pieces', 'effect', 'strength', 'size', 'params', 'mode', 'offsets'] as const;
type Uniforms = Record<(typeof UNIFORMS)[number], WebGLUniformLocation | null>;

interface Target {
    texture: WebGLTexture;
    buffer: WebGLFramebuffer;
}

/**
 * Draws images and videos with effects. Browsers only allow a few WebGL contexts at once, so there is one for all of them,
 * which copies its result into a normal canvas.
 */
class EffectRenderer {
    readonly #canvas = document.createElement('canvas');
    readonly #gl: WebGL2RenderingContext;
    readonly #uniforms: Uniforms;
    readonly #pieces: WebGLTexture;
    readonly #targets: [Target, Target];
    readonly #sources = new WeakMap<EffectSource, WebGLTexture>();

    constructor() {
        const gl = this.#canvas.getContext('webgl2', { antialias: false, depth: false });
        if (!gl) throw new Error('WebGL 2 is not available');
        this.#gl = gl;
        const program = createProgram(gl);
        gl.useProgram(program);
        this.#uniforms = Object.fromEntries(
            UNIFORMS.map((name) => [name, gl.getUniformLocation(program, name)]),
        ) as Uniforms;
        gl.uniform1i(this.#uniforms.image, 0);
        gl.uniform1i(this.#uniforms.pieces, 1);
        gl.bindVertexArray(gl.createVertexArray());
        this.#pieces = this.#createTexture(gl.NEAREST);
        this.#targets = [this.#createTarget(), this.#createTarget()];
    }

    get isLost(): boolean {
        return this.#gl.isContextLost();
    }

    #createTexture(filter: number): WebGLTexture {
        const gl = this.#gl;
        const texture = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
        gl.texParameteri(
            gl.TEXTURE_2D,
            gl.TEXTURE_MIN_FILTER,
            filter === gl.NEAREST ? gl.NEAREST : gl.LINEAR_MIPMAP_LINEAR,
        );
        return texture;
    }

    #createTarget(): Target {
        const gl = this.#gl;
        return { texture: this.#createTexture(gl.LINEAR), buffer: gl.createFramebuffer() };
    }

    #sourceOf(image: EffectSource): WebGLTexture {
        const known = this.#sources.get(image);
        if (known && !(image instanceof HTMLVideoElement)) return known;
        const gl = this.#gl;
        const texture = known ?? this.#createTexture(gl.LINEAR);
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
        gl.generateMipmap(gl.TEXTURE_2D);
        this.#sources.set(image, texture);
        return texture;
    }

    /** Frees the memory of the graphics card. */
    forget(image: EffectSource): void {
        const texture = this.#sources.get(image);
        if (texture) this.#gl.deleteTexture(texture);
        this.#sources.delete(image);
    }

    #resize(width: number, height: number): void {
        const gl = this.#gl;
        if (this.#canvas.width === width && this.#canvas.height === height) return;
        this.#canvas.width = width;
        this.#canvas.height = height;
        gl.viewport(0, 0, width, height);
        for (const { texture, buffer } of this.#targets) {
            gl.bindTexture(gl.TEXTURE_2D, texture);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
            gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
            gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
        }
    }

    /** The first effect is applied to the image, the second one to its result, and so on. */
    draw(image: EffectSource, frames: readonly EffectFrame[], output: HTMLCanvasElement): void {
        const { width, height } = output;
        const context = output.getContext('2d');
        if (!context || width === 0 || height === 0) return;
        const gl = this.#gl;
        gl.activeTexture(gl.TEXTURE0);
        this.#resize(width, height);
        gl.uniform2f(this.#uniforms.size, width, height);

        let input = this.#sourceOf(image);
        const passes = frames.length > 0 ? frames : [null];
        passes.forEach((frame, index) => {
            const target = index === passes.length - 1 ? null : this.#targets[index % 2 === 0 ? 0 : 1];
            this.#prepare(frame);
            gl.bindTexture(gl.TEXTURE_2D, input);
            gl.bindFramebuffer(gl.FRAMEBUFFER, target?.buffer ?? null);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
            if (!target) return;
            input = target.texture;
            gl.bindTexture(gl.TEXTURE_2D, input);
            // Pixelate and blur use smaller versions of the image.
            gl.generateMipmap(gl.TEXTURE_2D);
        });
        context.clearRect(0, 0, width, height);
        context.drawImage(this.#canvas, 0, 0);
    }

    #prepare(frame: EffectFrame | null): void {
        const gl = this.#gl;
        const { effect, strength, params, mode, offsets } = this.#uniforms;
        const name = frame === null ? 'none' : frame.type === 'deform' ? frame.shape : frame.type;
        gl.uniform1i(effect, EFFECT_NUMBERS[name]);
        gl.uniform1f(strength, frame?.strength ?? 0);
        switch (frame?.type) {
            case 'pixelate':
                gl.uniform4f(params, frame.columns, frame.rows ?? 0, 0, 0);
                break;
            case 'blur':
                gl.uniform4f(params, frame.radius, 0, 0, 0);
                break;
            case 'blend':
                gl.uniform4f(params, ...frame.color, 0);
                gl.uniform1i(mode, BLEND_MODES.indexOf(frame.mode));
                break;
            case 'turn':
                gl.uniform4f(params, frame.angle, 0, 0, 0);
                break;
            case 'flashlight':
                gl.uniform4f(params, frame.x, frame.y, frame.radius, 0);
                break;
            case 'deform':
                gl.uniform4f(params, frame.time, 0, 0, 0);
                break;
            case 'shredder':
                gl.uniform4f(params, frame.offsets.length, Number(frame.isHorizontal), 0, 0);
                gl.uniform1fv(offsets, frame.offsets);
                break;
            case 'puzzle': {
                const { shape, hasOutline, columns, rows, covered, knobs } = frame.pieces;
                const flag = (value: boolean | undefined) => (value ? 255 : 0);
                const data = Uint8Array.from(
                    covered.flatMap((isCovered, index) => [
                        flag(isCovered),
                        flag(knobs[index]?.right),
                        flag(knobs[index]?.next),
                        255,
                    ]),
                );
                gl.uniform4f(params, columns, rows, PIECE_SHAPE_NUMBERS[shape], Number(hasOutline));
                gl.activeTexture(gl.TEXTURE1);
                gl.bindTexture(gl.TEXTURE_2D, this.#pieces);
                gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
                gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
                gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, columns, rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
                gl.activeTexture(gl.TEXTURE0);
            }
        }
    }
}

function createProgram(gl: WebGL2RenderingContext): WebGLProgram {
    const program = gl.createProgram();
    for (const [type, source] of [
        [gl.VERTEX_SHADER, VERTEX_SHADER],
        [gl.FRAGMENT_SHADER, FRAGMENT_SHADER],
    ] as const) {
        const shader = gl.createShader(type);
        if (!shader) throw new Error('The shader could not be created');
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
            throw new Error(gl.getShaderInfoLog(shader) ?? 'The shader could not be compiled');
        }
        gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        throw new Error(gl.getProgramInfoLog(program) ?? 'The shaders could not be linked');
    }
    return program;
}

let shared: EffectRenderer | null = null;

/** Throws if the browser cannot draw effects. Creates a new one if the graphics card was reset. */
export function getEffectRenderer(): EffectRenderer {
    if (!shared || shared.isLost) shared = new EffectRenderer();
    return shared;
}

export function forgetSource(source: EffectSource): void {
    if (shared && !shared.isLost) shared.forget(source);
}
