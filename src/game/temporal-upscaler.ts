import { Scene } from "@babylonjs/core/scene";
import { Camera } from "@babylonjs/core/Cameras/camera";
import { Constants } from "@babylonjs/core/Engines/constants";
import { AbstractEngine } from "@babylonjs/core/Engines/abstractEngine";
import { RenderTargetWrapper } from "@babylonjs/core/Engines/renderTargetWrapper";
import { Effect } from "@babylonjs/core/Materials/effect";
import { Matrix } from "@babylonjs/core/Maths/math.vector";
import { PostProcess } from "@babylonjs/core/PostProcesses/postProcess";
import { ThinFSR1SharpenPostProcess } from "@babylonjs/core/PostProcesses/thinFSR1SharpenPostProcess";
import { PostProcessRenderEffect } from "@babylonjs/core/PostProcesses/RenderPipeline/postProcessRenderEffect";
import { PostProcessRenderPipeline } from "@babylonjs/core/PostProcesses/RenderPipeline/postProcessRenderPipeline";
import type { Observer } from "@babylonjs/core/Misc/observable";

import { AIR_SAMPLERS, AIR_UNIFORMS, bindAir } from "./air";

/**
 * Gathers one sharp picture out of many small ones, along the lines of FSR 2: every frame looks through a slightly
 * different part of each pixel, and what earlier frames saw is moved along with the camera and kept while it still fits.
 * Nothing tells it how soldiers, ships and waves move, so old colours that no longer fit their surroundings are dropped.
 */
Effect.ShadersStore.sultanTemporalFragmentShader = `
precision highp float;
varying vec2 vUV;
uniform sampler2D textureSampler;
uniform highp sampler2D depthSampler;
uniform sampler2D historySampler; // rgb and how much has been gathered, 1 = MOST
uniform mat4 back; // from this frame's screen to where the same place was in the last one
uniform vec4 sizes; // of the small picture, of the large one
uniform vec2 shake; // where this frame looks inside its pixels
uniform vec2 state; // the camera moved, there is a history
#define MOST 14.0
vec3 toLight(vec3 c) { return vec3(dot(c, vec3(0.25, 0.5, 0.25)), c.r * 0.5 - c.b * 0.5, dot(c, vec3(-0.25, 0.5, -0.25))); }
vec3 toColor(vec3 c) { float t = c.x - c.z; return vec3(t + c.y, c.x + c.z, t - c.y); }
// Catmull-Rom out of nine smooth reads: plain ones would blur a little more with every frame the camera moves
vec4 past(vec2 uv) {
	vec2 at = uv * sizes.zw, mid = floor(at - 0.5) + 0.5, f = at - mid;
	vec2 w0 = f * (-0.5 + f * (1.0 - 0.5 * f)), w1 = 1.0 + f * f * (-2.5 + 1.5 * f);
	vec2 w2 = f * (0.5 + f * (2.0 - 1.5 * f)), w3 = f * f * (-0.5 + 0.5 * f), w12 = w1 + w2;
	vec2 a = (mid - 1.0) / sizes.zw, b = (mid + w2 / w12) / sizes.zw, c = (mid + 2.0) / sizes.zw;
	vec4 sum = texture2D(historySampler, b) * w12.x * w12.y;
	sum += texture2D(historySampler, vec2(b.x, a.y)) * w12.x * w0.y + texture2D(historySampler, vec2(b.x, c.y)) * w12.x * w3.y;
	sum += texture2D(historySampler, vec2(a.x, b.y)) * w0.x * w12.y + texture2D(historySampler, vec2(c.x, b.y)) * w3.x * w12.y;
	return sum / (w12.x * w12.y + w12.x * (w0.y + w3.y) + w12.y * (w0.x + w3.x));
}
void main(void) {
	vec2 at = vUV * sizes.xy + shake;
	ivec2 mid = ivec2(floor(at)), last = ivec2(sizes.xy) - 1;
	float enlarged = sizes.z / sizes.x;
	vec3 sum = vec3(0.0), mean = vec3(0.0), square = vec3(0.0), low = vec3(9.0), high = vec3(-9.0);
	float total = 0.0, weights = 0.0, trust = 0.0;
	bool moving = state.x > 0.5;
	for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
		ivec2 cell = clamp(mid + ivec2(x, y), ivec2(0), last);
		vec3 c = toLight(texelFetch(textureSampler, cell, 0).rgb);
		vec2 off = vec2(mid + ivec2(x, y)) + 0.5 - at;
		float d = dot(off, off);
		// Lanczos of two lobes, as FSR writes it
		float d4 = min(d, 4.0), l = 0.4 * d4 - 1.0, k = 0.25 * d4 - 1.0;
		float w = (25.0 / 16.0 * l * l - 9.0 / 16.0) * k * k;
		sum += c * w;
		total += w;
		// a sample close to the middle of the large pixel says more about it
		trust = max(trust, exp(-1.6 * d * enlarged * enlarged));
		float g = exp(-0.7 * d);
		mean += c * g;
		square += c * c * g;
		weights += g;
		low = min(low, c);
		high = max(high, c);
	}
	vec3 now = clamp(sum / max(total, 0.001), low, high);
	trust = max(trust, 0.04);
	vec2 from = vUV;
	if (moving) {
		// the nearest thing around leads, or the edges of moving shapes would fray. The middle and the corners are enough to find it
		float near = 1.0;
		vec2 nearAt = vec2(mid) + 0.5;
		for (int i = 0; i < 5; i++) {
			ivec2 cell = clamp(mid + (i == 4 ? ivec2(0) : ivec2((i & 1) * 2 - 1, (i & 2) - 1)), ivec2(0), last);
			float depth = texelFetch(depthSampler, cell, 0).r;
			if (depth < near) { near = depth; nearAt = vec2(cell) + 0.5; }
		}
		vec2 here = nearAt / sizes.xy;
		vec4 was = back * vec4(here * 2.0 - 1.0, near * 2.0 - 1.0, 1.0);
		from += was.xy / was.w * 0.5 + 0.5 - (here - shake / sizes.xy);
	}
	if (state.y < 0.5 || any(lessThan(from, vec2(0.0))) || any(greaterThan(from, vec2(1.0)))) {
		gl_FragColor = vec4(toColor(now), trust / MOST);
		return;
	}
	// while the camera rests every pixel finds its own past in place
	vec4 old = moving ? past(from) : texture2D(historySampler, vUV);
	float gathered = clamp(old.a, 0.0, 1.0) * MOST;
	vec3 kept = toLight(old.rgb);
	mean /= weights;
	vec3 spread = sqrt(max(square / weights - mean * mean, 0.0)) * (moving ? 1.1 : 1.3) + 0.004;
	// pulled towards the middle of what is there now, not cut off per channel, which would shift the hue
	vec3 middle = clamp(mean, low, high), away = kept - middle;
	vec3 beyond = abs(away) / spread;
	float far = max(beyond.x, max(beyond.y, beyond.z));
	if (far > 1.0) {
		kept = middle + away / far;
		gathered *= mix(1.0, 0.02, clamp((far - 1.0) * 0.5, 0.0, 1.0)); // snowflakes and birds: start again
	}
	gathered = min(gathered, moving ? MOST * 0.6 : MOST);
	vec3 result = mix(kept, now, trust / (gathered + trust));
	// fires and glints are brighter than white. The hair less keeps the sharpening from dividing by zero on plain white
	gl_FragColor = vec4(clamp(toColor(result), 0.0, 8.0) * 0.9993, min(1.0, (gathered + trust) / MOST));
}`;

/** The numbers of Halton, which fill a pixel evenly however many of them are used. */
function halton(index: number, base: number): number {
	let part = 1, sum = 0;
	for (let i = index; i > 0; i = Math.floor(i / base)) sum += (part /= base) * (i % base);
	return sum;
}

type Numbers = ArrayLike<number>;

/** Babylon's matrices are single precision, too coarse to compare two frames of a map this wide: picture and history would swim. */
function multiply(a: Numbers, b: Numbers): number[] {
	const out = new Array<number>(16);
	for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) out[r * 4 + c] = a[r * 4] * b[c] + a[r * 4 + 1] * b[4 + c] + a[r * 4 + 2] * b[8 + c] + a[r * 4 + 3] * b[12 + c];
	return out;
}

/** Gauss and Jordan, always dividing by the largest number left in the column. */
function invert(m: Numbers): number[] | null {
	const rows = [0, 1, 2, 3].map((r) => [0, 1, 2, 3, 4, 5, 6, 7].map((c) => (c < 4 ? m[r * 4 + c] : c - 4 === r ? 1 : 0)));
	for (let c = 0; c < 4; c++) {
		let best = c;
		for (let r = c + 1; r < 4; r++) if (Math.abs(rows[r][c]) > Math.abs(rows[best][c])) best = r;
		if (!rows[best][c]) return null;
		[rows[c], rows[best]] = [rows[best], rows[c]];
		const by = rows[c][c];
		for (let k = 0; k < 8; k++) rows[c][k] /= by;
		for (let r = 0; r < 4; r++) {
			const times = rows[r][c];
			if (r !== c && times) for (let k = 0; k < 8; k++) rows[r][k] -= times * rows[c][k];
		}
	}
	return rows.flatMap((row) => row.slice(4));
}

/**
 * Changes how large an effect wants its picture. It then makes a new picture before the next frame and keeps its shader and
 * its place in line; building it again would hold up the game. Babylon has no public way to do this.
 */
export function resizeEffect(effect: PostProcess, factor: number): void {
	(effect as unknown as { _options: number })._options = 1 / factor;
}

export class TemporalUpscaler extends PostProcessRenderPipeline {
	/** It needs the depth of the picture and a history finer than 8 bits, or faint traces would stay forever. */
	public static IsSupported(engine: AbstractEngine): boolean {
		const caps = engine.getCaps();
		return !engine.isWebGPU && engine.version >= 2 && caps.depthTextureExtension && caps.textureHalfFloatRender && caps.textureHalfFloatLinearFiltering;
	}

	/** The first in line, into which the map is drawn. */
	private _air: PostProcess | null = null;
	private _gather: PostProcess | null = null;
	private _sharpen: PostProcess;
	private _thinSharpen: ThinFSR1SharpenPostProcess;
	private _histories: RenderTargetWrapper[] = [];
	private _drawing = 0;
	private _fresh = true;
	private _frame = 0;
	private _shake = { x: 0, y: 0 };
	private _last: number[] | null = null;
	private _moved = false;
	private _shaken = new Matrix();
	private _back = new Matrix();
	private _drawn: Observer<Scene>;

	public constructor(name: string, private _scene: Scene, private _camera: Camera, private _factor: number, private _occlusion: number) {
		super(_scene.getEngine(), name);
		this._thinSharpen = new ThinFSR1SharpenPostProcess(`${name}Sharpen`, this.engine);
		this._sharpen = new PostProcess(this._thinSharpen.name, ThinFSR1SharpenPostProcess.FragmentUrl, { uniforms: ThinFSR1SharpenPostProcess.Uniforms, engine: this.engine, effectWrapper: this._thinSharpen });
		this._sharpen.autoClear = false;
		this._sharpen.onApplyObservable.add((effect) => this._thinSharpen.updateConstants(effect, 0.9 - 0.55 * Math.min(1, (this._factor - 1) / 0.3)));
		// labels and picking must not feel the shaking
		this._drawn = _scene.onAfterDrawPhaseObservable.add(() => _scene.updateTransformMatrix());
		_scene.postProcessRenderPipelineManager.addPipeline(this);
		this._build();
	}

	public get scaleFactor(): number {
		return this._factor;
	}

	public set scaleFactor(factor: number) {
		if (this._factor === factor) return;
		this._factor = factor;
		// what was gathered so far is as large as the window and stays, so the change does not show
		if (this._air) resizeEffect(this._air, factor);
		if (this._gather) resizeEffect(this._gather, factor);
	}

	/** How strong the ambient occlusion is; 0 saves its work. */
	public set occlusion(strength: number) {
		this._occlusion = strength;
	}

	public override dispose(): void {
		this._scene.onAfterDrawPhaseObservable.remove(this._drawn);
		this._scene.postProcessRenderPipelineManager.detachCamerasFromRenderPipeline(this._name, [this._camera]);
		this._scene.postProcessRenderPipelineManager.removePipeline(this._name);
		this._air?.dispose(this._camera);
		this._gather?.dispose(this._camera);
		this._sharpen.dispose(this._camera);
		this._thinSharpen.dispose();
		for (const history of this._histories) history.dispose();
		this._histories = [];
		super.dispose();
	}

	/** The size of the first effect decides how large the map is drawn. */
	private _build(): void {
		const manager = this._scene.postProcessRenderPipelineManager;
		const gather = new PostProcess(`${this._name}Gather`, "sultanTemporal", {
			uniforms: ["back", "sizes", "shake", "state"],
			samplers: ["depthSampler", "historySampler"],
			size: 1 / this._factor,
			engine: this.engine,
			samplingMode: Constants.TEXTURE_NEAREST_SAMPLINGMODE,
			textureType: Constants.TEXTURETYPE_HALF_FLOAT,
		});
		const first = (this._air = new PostProcess(`${this._name}Air`, "sultanAir", {
			uniforms: AIR_UNIFORMS,
			samplers: AIR_SAMPLERS,
			size: 1 / this._factor,
			engine: this.engine,
			samplingMode: Constants.TEXTURE_NEAREST_SAMPLINGMODE,
			textureType: Constants.TEXTURETYPE_HALF_FLOAT,
		}));
		first.onApplyObservable.add((effect) => {
			const { m } = this._camera.getProjectionMatrix();
			effect._bindTexture("depthSampler", first.inputTexture._depthStencilTexture);
			effect.setFloat4("lens", m[0], m[5], m[10], m[14]);
			effect.setFloat2("size", first.width, first.height);
			effect.setFloat2("turn", this._frame % 64, this._occlusion);
			bindAir(effect, this._camera);
		});
		// before the picture is first bound: its depth becomes a texture that can be read
		first.onSizeChangedObservable.add(() => {
			const target = first.inputTexture;
			if (!target._depthStencilTexture) target.createDepthStencilTexture(0, false, this.engine.isStencilEnable, 1, this.engine.isStencilEnable ? Constants.TEXTUREFORMAT_DEPTH24_STENCIL8 : Constants.TEXTUREFORMAT_DEPTH24);
		});
		first.onActivateObservable.add(() => this._begin(first));
		gather.onApplyObservable.add((effect) => {
			const before = this._histories[1 - this._drawing];
			effect._bindTexture("depthSampler", first.inputTexture._depthStencilTexture);
			effect._bindTexture("historySampler", before.texture);
			effect.setMatrix("back", this._back);
			effect.setFloat4("sizes", gather.width, gather.height, before.width, before.height);
			effect.setFloat2("shake", this._shake.x, this._shake.y);
			effect.setFloat2("state", this._moved ? 1 : 0, this._fresh ? 0 : 1);
			this._fresh = false;
		});
		this._gather = gather;
		this._fresh = true;
		this.addEffect(new PostProcessRenderEffect(this.engine, `${this._name}Air`, () => first, true));
		this.addEffect(new PostProcessRenderEffect(this.engine, `${this._name}Gather`, () => gather, true));
		this.addEffect(new PostProcessRenderEffect(this.engine, `${this._name}Sharpen`, () => this._sharpen, true));
		manager.attachCamerasToRenderPipeline(this._name, [this._camera]);
	}

	/** Just before the map is drawn: moves the view by part of a pixel and works out how the camera moved. */
	private _begin(gather: PostProcess): void {
		const scene = this._scene;
		const width = this.engine.getRenderWidth(true), height = this.engine.getRenderHeight(true);
		if (this._histories[0]?.width !== width || this._histories[0]?.height !== height) {
			for (const history of this._histories) history.dispose();
			const options = { generateMipMaps: false, generateDepthBuffer: false, type: Constants.TEXTURETYPE_HALF_FLOAT, samplingMode: Constants.TEXTURE_BILINEAR_SAMPLINGMODE };
			this._histories = [0, 1].map(() => this.engine.createRenderTargetTexture({ width, height }, options));
			this._fresh = true;
			// making them unbound the picture
			this.engine.bindFramebuffer(gather.inputTexture);
		}
		this._drawing = 1 - this._drawing;
		this._sharpen.inputTexture = this._histories[this._drawing];

		// smaller pictures need more looks to see every part of a large pixel
		const looks = Math.ceil(8 * this._factor * this._factor);
		this._frame = (this._frame + 1) % looks;
		// now and then by a whole pixel more: graphics cards light bumps in fixed blocks of two by two, which would show
		this._shake.x = halton(this._frame + 1, 2) - 0.5 + Math.floor(halton(this._frame + 1, 5) * 2);
		this._shake.y = halton(this._frame + 1, 3) - 0.5 + Math.floor(halton(this._frame + 1, 7) * 2);

		const view = this._camera.getViewMatrix(), projection = this._camera.getProjectionMatrix();
		const p = Array.from(projection.m);
		const plain = multiply(view.m, p);
		for (let r = 0; r < 4; r++) {
			p[r * 4] += ((2 * this._shake.x) / gather.width) * p[r * 4 + 3];
			p[r * 4 + 1] += ((2 * this._shake.y) / gather.height) * p[r * 4 + 3];
		}
		const last = this._last;
		this._moved = !last || plain.some((n, i) => n !== last[i]);
		if (this._moved) {
			const out = invert(multiply(view.m, p));
			if (out && last) Matrix.FromArrayToRef(multiply(out, last), 0, this._back);
			else this._fresh = true;
		}
		this._last = plain;
		Matrix.FromArrayToRef(p, 0, this._shaken);
		scene.setTransformMatrix(view, this._shaken);
	}
}
