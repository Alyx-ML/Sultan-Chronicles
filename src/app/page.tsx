"use client";

import { useEffect, useRef, useState } from "react";

import { Scene } from "@babylonjs/core/scene";
import { Engine } from "@babylonjs/core/Engines/engine";
import { SceneLoaderFlags } from "@babylonjs/core/Loading/sceneLoaderFlags";

import "@babylonjs/core/Loading/loadingScreen";
import "@babylonjs/core/Loading/Plugins/babylonFileLoader";

import "@babylonjs/core/Cameras/camera";
import "@babylonjs/core/Cameras/universalCamera";

// Babylon only attaches the scene-file parsers of these classes when they are imported for their side effects.
import "@babylonjs/core/Meshes/transformNode";
import "@babylonjs/core/Meshes/mesh";
import "@babylonjs/core/Meshes/instancedMesh";
import "@babylonjs/core/Meshes/geometry";
import "@babylonjs/core/Meshes/groundMesh";

import "@babylonjs/core/Lights/directionalLight";
import "@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent";
import "@babylonjs/core/Lights/Shadows/cascadedShadowGenerator";

import "@babylonjs/core/Materials/PBR/pbrMaterial";
import "@babylonjs/core/Materials/standardMaterial";
import "@babylonjs/core/Materials/imageProcessingConfiguration";

import "@babylonjs/core/XR/features/WebXRDepthSensing";

import "@babylonjs/core/Rendering/depthRendererSceneComponent";
import "@babylonjs/core/Rendering/prePassRendererSceneComponent";

import "@babylonjs/core/Materials/Textures/cubeTexture";
import "@babylonjs/core/Materials/Textures/Loaders/envTextureLoader";

import "@babylonjs/materials/sky";

import { loadScene } from "babylonjs-editor-tools";

/**
 * We import the map of all scripts attached to objects in the editor.
 * This will allow the loader from `babylonjs-editor-tools` to attach the scripts to the
 * loaded objects (scene, meshes, transform nodes, lights, cameras, etc.).
 */
import { scriptsMap } from "@/scripts";
import { Interface } from "@/interface/interface";
import { uiState } from "@/game/ui-state";
import { keepForLater } from "@/game/offline";

/** Waits until the game has everything ready behind the loading screen, see warm-up.ts, but not forever. */
function prepared(scene: Scene, onProgress: (warmth: number) => void): Promise<void> {
	return new Promise((resolve) => {
		const finish = () => {
			leave();
			clearTimeout(timer);
			resolve();
		};
		const look = () => {
			if (scene.isDisposed || uiState.game) finish();
			else onProgress(uiState.warmth);
		};
		const leave = uiState.subscribe(look);
		const timer = setTimeout(finish, 20000);
		look();
	});
}

export default function Home() {
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const [progress, setProgress] = useState(0);
	const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");

	useEffect(() => {
		if (!canvasRef.current) {
			return;
		}

		const engine = new Engine(canvasRef.current, true, {
			stencil: true,
			canvasTabIndex: 0, // in its place on the page, not before everything else
			antialias: false, // the picture is smoothed before it gets to the canvas
			doNotHandleContextLost: true, // no second copy of everything to repair it from: see restart()
			audioEngine: true,
			adaptToDeviceRatio: true,
			disableWebGL2Support: false,
			useHighPrecisionFloats: true,
			powerPreference: "high-performance",
			failIfMajorPerformanceCaveat: false,
		});

		const scene = new Scene(engine);
		if (process.env.NODE_ENV !== "production") {
			// for debugging and automated playtests from the browser console
			(window as any).__scene = scene;
			(window as any).__ui = uiState;
		}

		handleLoad(engine, scene).catch((error) => {
			if (scene.isDisposed) {
				return;
			}
			console.error("Failed to load the game:", error);
			setStatus("failed");
		});

		let listener: () => void;
		window.addEventListener(
			"resize",
			(listener = () => {
				engine.resize();
			})
		);

		// the browser can take the graphics card away, for example after a long sleep: the game goes on from its save
		const restart = () => {
			const last = Number(sessionStorage.getItem("sultan-restart") ?? 0);
			if (Date.now() - last < 60000) return setStatus("failed");
			sessionStorage.setItem("sultan-restart", String(Date.now()));
			window.location.reload();
		};
		const canvas = canvasRef.current;
		canvas.addEventListener("webglcontextlost", restart);

		keepForLater();

		return () => {
			canvas.removeEventListener("webglcontextlost", restart);
			scene.dispose();
			engine.dispose();

			window.removeEventListener("resize", listener);
		};
	}, [canvasRef]);

	async function handleLoad(engine: Engine, scene: Scene) {
		// the scene file asks for a physics engine that nothing in the game uses: leaving it out saves its download
		scene.enablePhysics = () => false;

		SceneLoaderFlags.ForceFullSceneLoadingForIncremental = true;
		await loadScene("/scene/", "example.babylon", scene, scriptsMap, {
			quality: "high",
			onProgress: (value) => !scene.isDisposed && setProgress(Math.max(0, Math.min(1, value || 0)) * 0.4),
		});

		if (scene.isDisposed) {
			return;
		}

		// Babylon's loader can swallow parse errors and leave a half-loaded scene behind
		if (!scene.activeCamera || !scene.meshes.length) {
			throw new Error("the scene file was only partially loaded (no camera or meshes)");
		}

		scene.activeCamera.attachControl();

		await new Promise<void>((resolve, reject) => {
			engine.runRenderLoop(() => {
				try {
					scene.render();
				} catch (error) {
					reject(error); // while loading, this shows that something is wrong instead of waiting for ever
					throw error;
				}
			});
			void prepared(scene, (warmth) => setProgress(0.4 + 0.6 * warmth)).then(resolve);
		});
		if (!scene.isDisposed) setStatus("ready");
	}

	return (
		<main className="flex w-screen h-screen flex-col items-center justify-between">
			<canvas ref={canvasRef} onContextMenu={(event) => event.preventDefault()} className="w-full h-full outline-none select-none" />
			{status === "ready" && <Interface />}
			{status !== "ready" && (
				<div className="sc-loading">
					<h1>Sultan Chronicles</h1>
					{status === "loading" ? (
						<>
							<div className="sc-loading-bar" role="progressbar" aria-label="Loading the map" aria-valuenow={Math.round(progress * 100)}>
								<i style={{ width: `${Math.round(progress * 100)}%` }} />
							</div>
							<p>Unrolling the maps…</p>
						</>
					) : (
						<p data-tone="bad">The map could not be loaded. Reload the page to try again.</p>
					)}
				</div>
			)}
		</main>
	);
}
