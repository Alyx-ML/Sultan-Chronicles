import { Scene } from "@babylonjs/core/scene";
import { Material } from "@babylonjs/core/Materials/material";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import { Color3 } from "@babylonjs/core/Maths/math.color";

import { packed } from "./packed";
import buildings from "../data/building-kit.json";
import folk from "../data/folk-models.json";
import rocks from "../data/rock-models.json";

/** The buildings and surfaces made in Blender by tools/models: light models whose bricks, tiles and beams are baked into two shared pictures. */

export const KIT_MATERIAL = "SC_Kit";
/** People, beasts, ships and carts, with pictures of their own. */
export const FOLK_MATERIAL = "SC_Folk";
/** Leaves and grass, see foliage.ts: trees throw shadows, hedges and grass do not. */
export const FOLIAGE_MATERIAL = "SC_Foliage";
export const HERB_MATERIAL = "SC_Herbs";
/** Shrubs and long grass of the wild, and what is left of them in winter. The one gives way to the other, see SeasonPlugin. */
export const WILD_MATERIAL = "SC_Wild";
export const BARE_MATERIAL = "SC_Bare";
/** Scanned rocks, see tools/models/scanrocks.py. */
export const ROCK_MATERIAL = "SC_Rock";
export type Kit = "kit" | "folk" | "foliage" | "rock";
/** A figure is modelled in metres: this many units of the map to one, which makes a man 13 high. */
export const MAN = 7.2;
/** Side of the square of bare surface that each patch shows, in units of the kit; a door is 2.1 high. */
export const PATCH = 12;
/** How much larger than their own units the buildings stand on the map. */
export const GROWN = 1.9;

export interface Part {
	positions: number[];
	normals: number[];
	uvs: number[];
	indices: number[];
	/** Windows: x, depth, height, turn from the front, width, height of the pane. */
	lamps: number[][];
	/** 1 for every point that wears the colour of its realm. */
	cloth?: number[];
}

export interface Patch {
	/** Corners in the picture: low left, low right, high right, high left. */
	uv: number[][];
	/** Average colour, by which models divide the colour they want. */
	mean: number[];
}

const parts = { ...buildings.parts, ...folk.parts, ...rocks.parts } as unknown as Record<string, Part>;
const bark = (x: number, wide: number): Patch => ({ uv: [[x + 0.004, 0.004], [x + wide - 0.004, 0.004], [x + wide - 0.004, 0.246], [x + 0.004, 0.246]], mean: [0.5, 0.5, 0.5] });
const barks = { bark: bark(0, 0.125), palm: bark(0.125, 0.125), pine: bark(0.25, 0.25) };
const patches = { kit: buildings.patches, folk: folk.patches, foliage: barks, rock: {} } as unknown as Record<Kit, Record<string, Patch>>;

export function partOf(name: string): Part {
	return parts[name];
}

/** The same figure with empty hands: scythe and staff are loose pieces of twelve faces each. */
export function unarmed(name: string): string {
	const bare = `${name} unarmed`;
	if (parts[bare]) return bare;
	const { positions, indices } = parts[name];
	const root = positions.map((_, i) => i).slice(0, positions.length / 3);
	const find = (i: number): number => (root[i] === i ? i : (root[i] = find(root[i])));
	const first = new Map<string, number>();
	root.forEach((_, i) => {
		const key = positions.slice(i * 3, i * 3 + 3).join();
		if (first.has(key)) root[find(i)] = find(first.get(key)!);
		else first.set(key, i);
	});
	for (let i = 0; i < indices.length; i += 3) for (const k of [1, 2]) root[find(indices[i])] = find(indices[i + k]);
	const faces = new Map<number, number>();
	for (let i = 0; i < indices.length; i += 3) faces.set(find(indices[i]), (faces.get(find(indices[i])) ?? 0) + 1);
	parts[bare] = { ...parts[name], indices: indices.filter((i) => faces.get(find(i)) !== 12) };
	return bare;
}

export function patchOf(name: string, kit: Kit): Patch | undefined {
	return patches[kit][name];
}

/** The one material of everything built from the kit. Ask for it before the seasons change SC_Props. */
export const kitMaterial = (scene: Scene): StandardMaterial => pictured(scene, KIT_MATERIAL, "kit");

/** The material of people, beasts, ships and carts; seen from both sides, for sails and cloaks. */
export function folkMaterial(scene: Scene): StandardMaterial {
	const material = pictured(scene, FOLK_MATERIAL, "folk");
	material.backFaceCulling = false;
	material.twoSidedLighting = false; // the models bring normals that suit both sides
	return material;
}

/** Leaves are cut out of their pictures. The seasons need to know them by the colour of the model, see seasons.ts. */
export function foliageMaterial(scene: Scene, herbs = false): StandardMaterial {
	const material = cutOut(pictured(scene, herbs ? HERB_MATERIAL : FOLIAGE_MATERIAL, "foliage"));
	material.alphaCutOff = 0.08; // bare twigs are faint from afar
	return material;
}

export const wildMaterial = (scene: Scene): StandardMaterial => cutOut(pictured(scene, WILD_MATERIAL, "foliage"));

/** Bare twigs and dead stalks, see tools/models/winterplants.py. */
export const bareMaterial = (scene: Scene): StandardMaterial => cutOut(pictured(scene, BARE_MATERIAL, "winter"));

function cutOut(material: StandardMaterial): StandardMaterial {
	material.backFaceCulling = false;
	material.twoSidedLighting = false;
	material.diffuseTexture!.hasAlpha = true;
	material.useAlphaFromDiffuseTexture = false;
	material.transparencyMode = Material.MATERIAL_ALPHATEST;
	material.alphaCutOff = 0.2; // the seasons' shader cuts more exactly
	return material;
}

export const rockMaterial = (scene: Scene): StandardMaterial => pictured(scene, ROCK_MATERIAL, "rock");

function pictured(scene: Scene, name: string, kit: Kit | "winter"): StandardMaterial {
	const made = scene.getMaterialByName(name);
	if (made) return made as StandardMaterial;
	const props = scene.getMaterialByName("SC_Props") as StandardMaterial | null;
	const material = props?.clone(name) ?? new StandardMaterial(name, scene);
	material.diffuseColor = Color3.White();
	material.specularColor = Color3.Black();
	const picture = (file: string) => {
		const texture = packed(`/models/${file}`, scene);
		texture.wrapU = texture.wrapV = Texture.CLAMP_ADDRESSMODE;
		texture.anisotropicFilteringLevel = 8;
		return texture;
	};
	material.diffuseTexture = picture(kit);
	if (kit !== "winter") material.bumpTexture = picture(`${kit}-normal`);
	else material.bumpTexture = null;
	return material;
}

const SOLID = new Set(["SC_Props", KIT_MATERIAL, FOLK_MATERIAL, FOLIAGE_MATERIAL, ROCK_MATERIAL]);

/** Materials of solid scenery: they throw shadows and are mirrored in the water. */
export function isScenery(material: Material | null | undefined): boolean {
	return !!material && SOLID.has(material.name);
}
