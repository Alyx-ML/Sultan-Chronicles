"use client";

import { useEffect, useRef, useState } from "react";

import { Scene } from "@babylonjs/core/scene";
import { Engine } from "@babylonjs/core/Engines/engine";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { SceneLoaderFlags } from "@babylonjs/core/Loading/sceneLoaderFlags";
import { HavokPlugin } from "@babylonjs/core/Physics/v2/Plugins/havokPlugin";

import HavokPhysics from "@babylonjs/havok";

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

import "@babylonjs/core/Physics";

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
			antialias: true,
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

		return () => {
			scene.dispose();
			engine.dispose();

			window.removeEventListener("resize", listener);
		};
	}, [canvasRef]);

	async function handleLoad(engine: Engine, scene: Scene) {
		const havok = await HavokPhysics();
		if (scene.isDisposed) {
			return;
		}
		const physicsPlugin = new HavokPlugin(true, havok);
		// Scenes are in centimeters: Havok limits the linear velocity to 200 units/s by default, which is only 2 m/s. Raise it to 200 m/s.
		physicsPlugin.setVelocityLimits(200 * 100, 100);
		scene.enablePhysics(new Vector3(0, -981, 0), physicsPlugin);

		SceneLoaderFlags.ForceFullSceneLoadingForIncremental = true;
		await loadScene("/scene/", "example.babylon", scene, scriptsMap, {
			quality: "high",
			onProgress: (value) => !scene.isDisposed && setProgress(Math.max(0, Math.min(1, value || 0))),
		});

		if (scene.isDisposed) {
			return;
		}

		// Babylon's loader can swallow parse errors and leave a half-loaded scene behind
		if (!scene.activeCamera || !scene.meshes.length) {
			throw new Error("the scene file was only partially loaded (no camera or meshes)");
		}

		scene.activeCamera.attachControl();

		engine.runRenderLoop(() => {
			scene.render();
		});
		setStatus("ready");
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
