import { Scene } from "@babylonjs/core/scene";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import { InstancedMesh } from "@babylonjs/core/Meshes/instancedMesh";

import { fir, foliage, oak, palm, plant } from "./foliage";
import { Sculpt } from "./sculpt";

/**
 * Firs, oaks and palms for the places where the scene has its simple trees. Three of each are modelled, and every tree
 * of the scene takes one of them with its own turn and size.
 */

const SHAPES = 3;
/** From here on a tree is drawn in its simple form. */
const FAR = 1700;

/** Random numbers that are the same at every start. */
export function dice(seed: number): () => number {
	return () => {
		seed = (seed * 16807) % 2147483647;
		return seed / 2147483647;
	};
}

/** Remodels the trees of the scene. To be called once, before anything measures or copies the scenery. */
export function plantTrees(scene: Scene): void {
	const kinds: [string, (s: Sculpt, roll: () => number, far?: boolean) => void][] = [["PineTree", fir], ["OakTree", oak], ["PalmTree", palm]];
	kinds.forEach(([name, model], kind) => {
		const first = scene.getMeshByName(name) as Mesh | null;
		if (!first) return;
		const trees: AbstractMesh[] = [first, ...first.instances];
		const shapes = Array.from({ length: SHAPES }, (_, shape) => {
			const sculpt = plant();
			model(sculpt, dice(1013 * (kind + 1) + 7919 * (shape + 1)));
			return sculpt;
		});
		const simplify = (mesh: Mesh, shape: number) => {
			const far = plant();
			model(far, dice(1013 * (kind + 1) + 7919 * (shape + 1)), true);
			const simple = far.build(`Simple${name}${shape}`, scene, foliage(scene));
			simple.alwaysSelectAsActiveMesh = false;
			simple.receiveShadows = true;
			mesh.addLODLevel(FAR, simple);
		};
		shapes[0].pour(first);
		first.material = foliage(scene);
		first.hasVertexAlpha = false;
		simplify(first, 0);
		for (let shape = 1; shape < SHAPES; shape++) {
			let source: Mesh | null = null;
			for (let i = shape; i < trees.length; i += SHAPES) {
				const old = trees[i] as InstancedMesh;
				const tree: AbstractMesh = source ? source.createInstance(old.name) : (source = shapes[shape].pour(new Mesh(old.name, scene)));
				if (tree === source) {
					tree.material = first.material;
					tree.hasVertexAlpha = false;
					simplify(source!, shape);
				}
				tree.parent = old.parent;
				tree.position.copyFrom(old.position);
				tree.rotation.copyFrom(old.rotation);
				tree.scaling.copyFrom(old.scaling);
				tree.isPickable = false;
				tree.isVisible = old.isVisible;
				old.dispose();
			}
		}
	});
}
