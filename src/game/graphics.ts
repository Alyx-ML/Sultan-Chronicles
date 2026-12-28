import "@babylonjs/core/PostProcesses/RenderPipeline/postProcessRenderPipelineManagerSceneComponent";

import { Scene } from "@babylonjs/core/scene";
import { Camera } from "@babylonjs/core/Cameras/camera";
import { DefaultRenderingPipeline } from "@babylonjs/core/PostProcesses/RenderPipeline/Pipelines/defaultRenderingPipeline";
import { FSR1RenderingPipeline } from "@babylonjs/core/PostProcesses/RenderPipeline/Pipelines/fsr1RenderingPipeline";

import { Detail, GraphicsChoice, GraphicsState, ladderOf, loadGraphics, loadSettled, nameOf, storeGraphics, storeSettled } from "./graphics-settings";

/** Below this many frames a second the game gives up some sharpness or detail. */
const TOO_SLOW = 48;
/** At or above this it may try for more. Screens that refresh 60 times a second never show much higher. */
const SMOOTH = 57;
const WINDOW = 1500;
/** Smooths the edges of the map: samples per pixel when drawn at full size, and when FSR enlarges it. */
const SAMPLES: Record<Detail, [number, number]> = { High: [4, 4], Medium: [1, 4], Low: [1, 2] };

/** Applies the graphics settings and, where the player leaves it to the game, trades sharpness for speed. */
export class Graphics {
	public choice: GraphicsChoice = loadGraphics();
	private _steps = ladderOf(this.choice);
	private _at = Math.max(0, this._steps.findIndex((s) => nameOf(s) === loadSettled()));
	private _fsr: FSR1RenderingPipeline | null = null;
	private _frames = 0;
	private _elapsed = 0;
	/** Time to let the picture settle before judging it: loading and changes cause slow frames of their own. */
	private _settle = 3000;
	private _smoothFor = 0;
	/** How long it must run smoothly before trying a better step. Doubles each time that fails. */
	private _patience = 8000;
	private _climbed = false;

	public constructor(private _scene: Scene, private _camera: Camera, private _onDetail: (detail: Detail) => void) {
		this._apply();
	}

	public get state(): GraphicsState {
		return this._steps[this._at];
	}

	public choose(choice: GraphicsChoice): void {
		this.choice = choice;
		storeGraphics(choice);
		this._steps = ladderOf(choice);
		this._at = 0; // a new choice starts with the best it allows
		this._patience = 8000;
		this._climbed = false;
		this._apply();
	}

	/** Called every frame with the time since the last one, not capped. */
	public update(ms: number): void {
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
		this._frames++;
		this._elapsed += ms;
		if (this._elapsed < WINDOW) return;
		const rate = (this._frames * 1000) / this._elapsed;
		this._smoothFor = rate >= SMOOTH ? this._smoothFor + this._elapsed : 0;
		this._frames = this._elapsed = 0;

		if (rate < TOO_SLOW && this._at < this._steps.length - 1) {
			// the better step was too much: wait longer before the next try
			if (this._climbed) this._patience = Math.min(600000, this._patience * 2);
			this._climbed = false;
			this._at = Math.min(this._steps.length - 1, this._at + (rate < TOO_SLOW * 0.6 ? 2 : 1));
			this._apply();
		} else if (this._smoothFor >= this._patience && this._at > 0) {
			this._climbed = true;
			this._at--;
			this._apply();
		}
	}

	public dispose(): void {
		this._fsr?.dispose();
		this._fsr = null;
	}

	private _restart(settle: number): void {
		this._settle = settle;
		this._frames = this._elapsed = this._smoothFor = 0;
	}

	private _apply(): void {
		const { detail, factor } = this.state;
		const manager = this._scene.postProcessRenderPipelineManager;
		const grading = manager.supportedPipelines.find((p) => p instanceof DefaultRenderingPipeline) as DefaultRenderingPipeline | undefined;
		const linear = grading?.imageProcessing?.fromLinearSpace ?? false;
		const samples = SAMPLES[detail][factor > 1 ? 1 : 0];

		if ((this._fsr?.scaleFactor ?? 1) !== factor) {
			// the map is drawn at the size of the first effect in line, so FSR has to come before the colour grading
			if (grading) manager.detachCamerasFromRenderPipeline(grading._name, [this._camera]);
			if (factor <= 1) {
				this._fsr?.dispose();
				manager.removePipeline("Upscaling");
				this._fsr = null;
			} else {
				this._fsr ??= new FSR1RenderingPipeline("Upscaling", this._scene, [this._camera]);
				this._fsr.scaleFactor = factor;
			}
			if (grading) manager.attachCamerasToRenderPipeline(grading._name, this._camera);
		}
		if (this._fsr) this._fsr.samples = samples;
		if (grading) {
			grading.samples = this._fsr ? 1 : samples;
			// a rebuilt pipeline forgets this, and the whole map would turn pale
			if (grading.imageProcessing && grading.imageProcessing.fromLinearSpace !== linear) grading.imageProcessing.fromLinearSpace = linear;
		}
		this._onDetail(detail);
		if (this._steps.length > 1) storeSettled(this.state);
		this._restart(1500);
	}
}
