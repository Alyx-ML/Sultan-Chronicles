import "@babylonjs/core/PostProcesses/RenderPipeline/postProcessRenderPipelineManagerSceneComponent";

import "@babylonjs/core/Engines/AbstractEngine/abstractEngine.timeQuery";
import "@babylonjs/core/Engines/Extensions/engine.query";

import { Scene } from "@babylonjs/core/scene";
import { Camera } from "@babylonjs/core/Cameras/camera";
import { ImageProcessingConfiguration } from "@babylonjs/core/Materials/imageProcessingConfiguration";
import { DefaultRenderingPipeline } from "@babylonjs/core/PostProcesses/RenderPipeline/Pipelines/defaultRenderingPipeline";
import { FSR1RenderingPipeline } from "@babylonjs/core/PostProcesses/RenderPipeline/Pipelines/fsr1RenderingPipeline";

import type { PostProcess } from "@babylonjs/core/PostProcesses/postProcess";
import { ShaderStore } from "@babylonjs/core/Engines/shaderStore";
import { imageProcessingFunctions } from "@babylonjs/core/Shaders/ShadersInclude/imageProcessingFunctions";

import { groundDetail } from "./ground";
import { TemporalUpscaler, resizeEffect } from "./temporal-upscaler";
import { Detail, GraphicsChoice, GraphicsState, ladderOf, loadGraphics, loadSettled, nameOf, nearestStep, storeGraphics, storeSettled } from "./graphics-settings";

/** Below this many frames a second the game gives up some sharpness or detail. */
const TOO_SLOW = 48;
/** At or above this it may try for more. Screens that refresh 60 times a second never show much higher. */
const SMOOTH = 57;
const WINDOW = 1500;
/** Frames this many times longer than the usual one are hitches: a busy day in the game or a save, which no graphics setting would cure. */
const HITCH = 2.5;
/** When the graphics card is busy for less than this share of a frame, a slow game is not its fault. */
const IDLE = 0.55;
/** Smooths the edges of the map without the temporal upscaler: samples per pixel when drawn at full size, and when FSR 1 enlarges it. */
const SAMPLES: Record<Detail, [number, number]> = { High: [4, 4], Medium: [1, 4], Low: [1, 2] };

/** Strength of the ambient occlusion, which the temporal upscaler brings along. */
const OCCLUSION: Record<Detail, number> = { High: 3.6, Medium: 3.6, Low: 0 };

const BLOOM = { threshold: 1.2, weight: 0.5, kernel: 72 };
const GRADE = { exposure: 1.15, contrast: 1.08 };
// the neutral tone curve also takes a little off everything to undo reflections in photographed colours, which leaves
// shadows black. Here only its upper end is wanted: colours stay as painted, and lights brighter than white keep their hue
imageProcessingFunctions.shader = imageProcessingFunctions.shader.replace("color-=offset;", "");
ShaderStore.IncludesShadersStore[imageProcessingFunctions.name] = imageProcessingFunctions.shader;

/** Applies the graphics settings and, where the player leaves it to the game, trades sharpness for speed. */
export class Graphics {
	public choice: GraphicsChoice = loadGraphics();
	private _steps = ladderOf(this.choice);
	private _at = Math.max(0, this._steps.findIndex((s) => nameOf(s) === loadSettled()));
	private _fsr: FSR1RenderingPipeline | null = null;
	private _gathering: TemporalUpscaler | null = null;
	/** What the scene itself asks for. */
	private _fxaa: boolean | null = null;
	private _times: number[] = [];
	private _elapsed = 0;
	/** Windows in a row that were too slow. */
	private _slow = 0;
	/** The detail that the shaders are made for, see _apply. */
	private _built: Detail | null = null;
	private _shown = "";
	/** Time to let the picture settle before judging it: loading and changes cause slow frames of their own. */
	private _settle = 3000;
	private _smoothFor = 0;
	/** How long it must run smoothly before trying a better step. Doubles each time that fails. */
	private _patience = 8000;
	private _climbed = false;
	/** Time the graphics card spent on the frames of this window, where the browser tells. Some count the waiting too, so only little work says something. */
	private _worked = 0;
	private _timed = 0;

	public constructor(private _scene: Scene, private _camera: Camera, private _onDetail: (detail: Detail, built: Detail) => void) {
		const engine = _scene.getEngine();
		if (engine.getCaps().timerQuery) engine.captureGPUFrameTime(true);
		this._apply();
	}

	public get state(): GraphicsState {
		return this._steps[this._at];
	}

	/** Whether this computer can run the temporal upscaler. */
	public get canGather(): boolean {
		return TemporalUpscaler.IsSupported(this._scene.getEngine());
	}

	public get temporal(): boolean {
		return this._gathering !== null;
	}

	public choose(choice: GraphicsChoice): void {
		const before = this.state;
		this.choice = choice;
		storeGraphics(choice);
		this._steps = ladderOf(choice);
		this._at = nearestStep(this._steps, before);
		this._built = null;
		this._patience = 8000;
		this._climbed = false;
		this._apply();
	}

	/** Called every frame with the time since the last one, not capped. `resting`: a menu covers the game, so a hitch does no harm. */
	public update(ms: number, resting: boolean): void {
		if (resting && this._built !== this.state.detail) {
			this._built = this.state.detail;
			this._tell();
			this._restart(1500);
			return;
		}
		if (this._steps.length < 2) return;
		// a hidden tab or a hitch says nothing about the graphics
		if (ms > 400 || document.hidden) {
			this._restart(1000);
			return;
		}
		if (this._settle > 0) {
			this._settle -= ms;
			return;
		}
		this._times.push(ms);
		this._elapsed += ms;
		const worked = this._scene.getEngine().getCaps().timerQuery ? this._scene.getEngine().getGPUFrameTimeCounter().current / 1e6 : 0;
		if (worked > 0) {
			this._worked += worked;
			this._timed++;
		}
		if (this._elapsed < WINDOW) return;
		const work = this._timed > 5 ? this._worked / this._timed : null;
		this._worked = this._timed = 0;
		const usual = [...this._times].sort((a, b) => a - b)[this._times.length >> 1];
		const even = this._times.filter((t) => t <= usual * HITCH);
		const rate = (even.length * 1000) / even.reduce((sum, t) => sum + t, 0);
		this._smoothFor = rate >= SMOOTH ? this._smoothFor + this._elapsed : 0;
		this._times = [];
		this._elapsed = 0;
		this._slow = rate < TOO_SLOW ? this._slow + 1 : 0;

		// a short dip passes by itself, only a real struggle is answered at once
		if ((this._slow > 1 || rate < TOO_SLOW * 0.6) && this._at < this._steps.length - 1) {
			// the better step was too much: wait longer before the next try
			if (this._climbed) this._patience = Math.min(600000, this._patience * 2);
			this._climbed = false;
			let next = Math.min(this._steps.length - 1, this._at + (rate < TOO_SLOW * 0.6 ? 2 : 1));
			// the processor is what holds it up: a blurrier picture would not help, only fewer things to draw
			if (work !== null && work < (1000 / rate) * IDLE) next = this._steps.findIndex((s, i) => i > this._at && s.detail !== this.state.detail);
			if (next < 0) return;
			this._at = next;
			this._apply();
		} else if (this._smoothFor >= this._patience && this._at > 0) {
			this._climbed = true;
			this._at--;
			this._apply();
		}
	}

	public dispose(): void {
		const engine = this._scene.getEngine();
		if (engine.getCaps().timerQuery) engine.captureGPUFrameTime(false);
		this._fsr?.dispose();
		this._gathering?.dispose();
		this._fsr = this._gathering = null;
		groundDetail.step = 1;
	}

	private _restart(settle: number): void {
		this._settle = settle;
		this._times = [];
		this._elapsed = this._smoothFor = this._worked = this._timed = this._slow = 0;
	}

	private _apply(): void {
		const { detail, factor } = this.state;
		const manager = this._scene.postProcessRenderPipelineManager;
		const grading = manager.supportedPipelines.find((p) => p instanceof DefaultRenderingPipeline) as DefaultRenderingPipeline | undefined;
		this._fxaa ??= grading?.fxaaEnabled ?? false;
		const linear = grading?.imageProcessing?.fromLinearSpace ?? false;
		const gather = this.choice.upscaler === "TAA" && this.canGather;
		// the frames of the temporal upscaler smooth each other
		const samples = gather ? 1 : SAMPLES[detail][factor > 1 ? 1 : 0];
		groundDetail.step = gather ? 1 / factor : 1;

		// where the game moves along the steps by itself FSR 1 stays in line at full size too: taking it out and in holds up the game
		const enlarge = !gather && (factor > 1 || this._steps.some((s) => s.factor > 1));

		if (gather === this.temporal && enlarge === (this._fsr !== null)) {
			if (this._gathering) this._gathering.scaleFactor = factor;
			if (this._fsr && this._fsr.scaleFactor !== factor) {
				const inside = this._fsr as unknown as { _scaleFactor: number; _upscalePostProcess: PostProcess | null };
				inside._scaleFactor = factor;
				if (inside._upscalePostProcess) resizeEffect(inside._upscalePostProcess, factor);
			}
		} else {
			// the map is drawn at the size of the first effect in line, so the upscaler has to come before the colour grading
			if (grading) manager.detachCamerasFromRenderPipeline(grading._name, [this._camera]);
			if (!enlarge) {
				this._fsr?.dispose();
				manager.removePipeline("Upscaling");
				this._fsr = null;
			}
			if (!gather) {
				this._gathering?.dispose();
				this._gathering = null;
			} else if (this._gathering) {
				this._gathering.scaleFactor = factor;
			} else {
				this._gathering = new TemporalUpscaler("Gathering", this._scene, this._camera, factor, OCCLUSION[detail]);
			}
			if (enlarge) {
				this._fsr ??= new FSR1RenderingPipeline("Upscaling", this._scene, [this._camera]);
				this._fsr.scaleFactor = factor;
			}
			const fxaa = !gather && this._fxaa; // its blur would undo what the frames gathered
			if (grading && grading.fxaaEnabled !== fxaa) grading.fxaaEnabled = fxaa; // builds the pipeline again, which attaches it too
			else if (grading) manager.attachCamerasToRenderPipeline(grading._name, this._camera);
		}
		if (this._gathering) this._gathering.occlusion = OCCLUSION[detail];
		if (this._fsr) this._fsr.samples = samples;
		if (grading) {
			// lights brighter than white glow, and what is too bright for the screen keeps its hue instead of turning white
			grading.bloomThreshold = BLOOM.threshold;
			grading.bloomWeight = BLOOM.weight;
			if (grading.bloomKernel !== BLOOM.kernel) grading.bloomKernel = BLOOM.kernel;
			if (grading.bloomEnabled !== (detail !== "Low")) grading.bloomEnabled = detail !== "Low";
			if (grading.imageProcessing) {
				grading.imageProcessing.toneMappingEnabled = true;
				grading.imageProcessing.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_KHR_PBR_NEUTRAL;
				grading.imageProcessing.exposure = GRADE.exposure;
				grading.imageProcessing.contrast = GRADE.contrast;
			}
			grading.samples = this._fsr || gather ? 1 : samples;
			// a rebuilt pipeline forgets this, and the whole map would turn pale
			if (grading.imageProcessing && grading.imageProcessing.fromLinearSpace !== linear) grading.imageProcessing.fromLinearSpace = linear;
		}
		// some of the detail is part of the shaders, and making those of the whole map again stops the game for a moment. When the
		// game changes the detail by itself they wait until a menu is open or for the next visit
		this._built ??= detail;
		this._tell();
		if (this._steps.length > 1) storeSettled(this.state);
		this._restart(1000);
	}

	private _tell(): void {
		const { detail } = this.state, built = this._built ?? detail;
		if (this._shown === `${detail} ${built}`) return;
		this._shown = `${detail} ${built}`;
		this._onDetail(detail, built);
	}
}
