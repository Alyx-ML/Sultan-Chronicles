import { Scene } from "@babylonjs/core/scene";
import { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { AdvancedDynamicTexture } from "@babylonjs/gui/2D/advancedDynamicTexture";
import { Control } from "@babylonjs/gui/2D/controls/control";
import { Rectangle } from "@babylonjs/gui/2D/controls/rectangle";
import { Image } from "@babylonjs/gui/2D/controls/image";
import { TextBlock } from "@babylonjs/gui/2D/controls/textBlock";
import { flagKey } from "./flags";
import type { Bearer } from "./heraldry";
import { badgeSvg, pennantSvg, pictureOf, plateSvg, ribbonSvg, type Badge } from "./map-art";

/** Names and army counters that sit on the map itself. Everything around the map is HTML, see src/interface. */

const CLIP = 0; // TextWrapping.Clip: a const enum, which isolatedModules cannot import
const PLATE_W = 56;
const COUNTER_W = PLATE_W + 14;
const COUNTER_H = 42;
/** Armies carry their standard above their heads; city names hang below. */
const COUNTER_DROP = -34;

/** A label that may step aside for its neighbours. Sizes and offsets are in CSS pixels. */
interface Placeable {
	box: Rectangle;
	width(): number;
	height: number;
	/** Usual distance below the point it names. */
	home: number;
}

export interface NameLabel extends Placeable {
	text: TextBlock;
}

/** Edges of something already on the map: left, top, right, bottom. */
type Edges = [number, number, number, number];
/** Free space a label needs before it moves back or reappears, so that it doesn't flicker at the limit. */
const EASE = 8;
/** Names and standards fade over this many pixels before they would run under a panel. */
const FADE = 28;

/** A city's name on a ribbon in its holder's colour, with their pennant before it and a badge behind. */
export interface CityTag extends Placeable {
	capital: boolean;
	/** `mine` marks the player's own cities. */
	hold(realm: Bearer | null, badge: Badge, mine: boolean): void;
}

export interface CounterState {
	men: string;
	/** 0..1 */
	strength: number;
	morale: number;
	selected: boolean;
	/** Outline that tells friend from foe. */
	edge: string;
}

export interface ArmyCounter {
	box: Rectangle;
	set(state: CounterState): void;
}

function fontOf(variable: string, fallback: string): string {
	const value = typeof document === "undefined" ? "" : getComputedStyle(document.documentElement).getPropertyValue(variable).trim();
	return value ? `${value}, ${fallback}` : fallback;
}

function edges(x: number, y: number, width: number, height: number): Edges {
	return [x - width / 2, y - height / 2, x + width / 2, y + height / 2];
}

/** 1 well clear of the panels, 0 where one would be touched. */
function clearance(e: Edges, covers: Edges[]): number {
	let gap = FADE;
	for (const c of covers) gap = Math.min(gap, Math.max(c[0] - e[2], e[0] - c[2], c[1] - e[3], e[1] - c[3]));
	return Math.max(0, gap / FADE);
}

function fade(box: Rectangle, alpha: number): void {
	const step = Math.round(alpha * 20) / 20; // every change draws the whole layer again
	if (box.alpha !== step) box.alpha = step;
}

export class MapLabels {
	public texture: AdvancedDynamicTexture;
	private _names = fontOf("--font-names", "Georgia, serif");
	private _figures = fontOf("--font-interface", "Helvetica, Arial, sans-serif");
	private _pen = typeof document === "undefined" ? null : document.createElement("canvas").getContext("2d");
	private _widths = new Map<string, number>();
	/** City tags measure their names, so they are drawn again once the web fonts are there. */
	private _redraw: (() => void)[] = [];
	/** The drawing each picture should show, in case an older one is finished later. */
	private _wanted = new WeakMap<Image, string>();
	/** Which of its places each label uses; -1 while there is no room for it. */
	private _places = new WeakMap<Rectangle, number>();

	public constructor(private _scene: Scene) {
		this.texture = AdvancedDynamicTexture.CreateFullscreenUI("MapLabels", true, _scene);
		if (this.texture.layer) this.texture.layer.applyPostProcess = false; // colour grading and smoothing would blur the small print
		this.fit();
		// text drawn before the web fonts arrive would keep the fallback face
		if (typeof document !== "undefined") document.fonts?.ready.then(() => {
			this._widths.clear();
			if (!this.texture.getScene()) return;
			for (const draw of this._redraw) draw();
			this.texture.markAsDirty();
		});
	}

	/** Keeps one unit equal to one CSS pixel, whatever the screen density. */
	public fit(): void {
		const engine = this._scene.getEngine();
		const height = Math.round(engine.getRenderHeight() * engine.getHardwareScalingLevel());
		if (height && this.texture.idealHeight !== height) this.texture.idealHeight = height;
	}

	public name(mesh: AbstractMesh, value: string, size: number, color: string, offsetY = 0): NameLabel {
		const box = this._box(mesh, offsetY);
		box.adaptWidthToChildren = true;
		box.adaptHeightToChildren = true;
		box.thickness = 0;
		const text = new TextBlock();
		text.text = value;
		text.fontFamily = this._names;
		text.fontSize = size;
		text.color = color;
		text.textWrapping = CLIP;
		text.resizeToFit = true;
		text.outlineWidth = 4;
		text.outlineColor = "#1d0f11cc";
		box.addControl(text);
		box.isVisible = false;
		return { box, text, height: size + 6, home: offsetY, width: () => this._widthOf(value, `${size}px ${this._names}`) };
	}

	public tag(mesh: AbstractMesh, value: string, capital: boolean, offsetY: number): CityTag {
		const box = this._box(mesh, offsetY);
		const size = capital ? 16 : 15;
		const [flagW, flagH, ribbonH, badgeD] = capital ? [24, 40, 25, 21] : [20, 34, 22, 19];
		const from = flagW - 6; // the ribbon starts behind the pennant
		const font = `${capital ? 700 : 400} ${size}px ${this._names}`;
		let badge: Badge = "";
		const ribbonW = () => this._widthOf(value, font) + 27;
		const width = () => from + ribbonW() + (badge ? badgeD - 9 : 0);
		box.thickness = 0;
		box.height = `${flagH}px`;
		const ribbon = this._picture(box, from, 4, 0, ribbonH);
		const text = new TextBlock();
		text.text = value;
		text.fontFamily = this._names;
		text.fontSize = size;
		text.fontWeight = capital ? "700" : "400";
		text.color = "#fdf3dc";
		text.outlineWidth = 3;
		text.outlineColor = "#1d0f11b0";
		text.textWrapping = CLIP;
		text.textHorizontalAlignment = Control.HORIZONTAL_ALIGNMENT_LEFT;
		text.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_LEFT;
		text.verticalAlignment = Control.VERTICAL_ALIGNMENT_TOP;
		text.left = `${flagW + 4}px`;
		text.top = "4px";
		text.height = `${ribbonH}px`;
		box.addControl(text);
		const pennant = this._picture(box, 0, 0, flagW, flagH);
		const medal = this._picture(box, 0, 4 + (ribbonH - badgeD) / 2, badgeD, badgeD);
		box.isVisible = false;
		let held: string | null = null, holder: Bearer | null = null, mine = false;
		const draw = () => {
			const w = ribbonW();
			box.width = `${width()}px`;
			text.width = `${w}px`;
			ribbon.width = `${w}px`;
			medal.left = `${from + w - 9}px`;
			medal.isVisible = !!badge;
			this._show(ribbon, ribbonSvg(holder?.color ?? "", w, ribbonH, mine, capital));
			this._show(pennant, pennantSvg(holder, flagW, flagH));
			if (badge) this._show(medal, badgeSvg(badge, badgeD));
		};
		this._redraw.push(() => { if (held !== null) draw(); });
		return {
			box,
			capital,
			height: flagH,
			home: offsetY,
			width,
			hold: (realm, kind, own) => {
				const key = `${realm ? flagKey(realm) : ""}|${kind}|${own}`;
				if (key === held) return;
				held = key;
				holder = realm;
				badge = kind;
				mine = own;
				draw();
			},
		};
	}

	/** An army's standard with its head count, and a strength bar over a morale bar. */
	public counter(mesh: AbstractMesh, realm: Bearer): ArmyCounter {
		const box = this._box(mesh, COUNTER_DROP);
		box.width = `${COUNTER_W}px`;
		box.height = `${COUNTER_H}px`;
		box.thickness = 0;
		const plate = this._picture(box, COUNTER_W - PLATE_W, 9, PLATE_W, 26);

		const men = new TextBlock();
		men.fontFamily = this._figures;
		men.fontSize = 14;
		men.fontWeight = "600";
		men.color = "#fdf3dc";
		men.left = "11px";
		men.top = "-3px";
		men.textWrapping = CLIP;
		box.addControl(men);

		const bar = (color: string, top: number) => {
			const track = new Rectangle();
			track.width = `${PLATE_W - 22}px`;
			track.height = "2px";
			track.left = `${COUNTER_W - PLATE_W + 15}px`;
			track.top = `${top}px`;
			track.thickness = 0;
			track.background = "#120708";
			track.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_LEFT;
			track.verticalAlignment = Control.VERTICAL_ALIGNMENT_TOP;
			const fill = new Rectangle();
			fill.thickness = 0;
			fill.background = color;
			fill.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_LEFT;
			track.addControl(fill);
			box.addControl(track);
			return fill;
		};
		const strength = bar("#d9c9a8", 26);
		const morale = bar("#86bf74", 29);
		this._show(this._picture(box, 0, 0, 25, COUNTER_H), pennantSvg(realm, 25, COUNTER_H, true));

		let last = "";
		return {
			box,
			set: (s) => {
				const key = `${s.men}|${Math.round(s.strength * 50)}|${Math.round(s.morale * 50)}|${s.selected}|${s.edge}`;
				if (key === last) return;
				last = key;
				men.text = s.men;
				strength.width = `${Math.round(Math.max(0, Math.min(1, s.strength)) * 100)}%`;
				morale.width = `${Math.round(Math.max(0, Math.min(1, s.morale)) * 100)}%`;
				this._show(plate, plateSvg(s.selected ? "#ffd98a" : s.edge, PLATE_W, 26, s.selected));
				box.zIndex = s.selected ? 1 : 0;
			},
		};
	}

	/**
	 * Shows the labels without letting them cover each other or an army counter. The first in the list choose first;
	 * one that finds no free place around its city stays hidden until there is room. `covers` are the panels around the map.
	 */
	public arrange(labels: Placeable[], counters: ArmyCounter[], covers: Edges[]): void {
		const taken: Edges[] = [...covers];
		for (const { box } of counters) {
			const at = this._pointOf(box);
			if (!at) continue;
			const spot = edges(at.x, at.y + COUNTER_DROP, COUNTER_W, COUNTER_H);
			taken.push(spot);
			fade(box, clearance(spot, covers));
		}
		const free = (e: Edges, gap: number) => taken.every((t) => e[0] - gap >= t[2] || e[2] + gap <= t[0] || e[1] - gap >= t[3] || e[3] + gap <= t[1]);
		for (const label of labels) {
			const { box, height, home } = label;
			const at = this._pointOf(box);
			if (!at) {
				box.isVisible = false;
				continue;
			}
			const width = label.width();
			const aside = width / 2 + 16;
			// below its city, further below, above, right, left
			const places = [[0, home], [0, home + height + 3], [0, -home], [aside, 0], [-aside, 0]];
			const spot = (i: number) => edges(at.x + places[i][0], at.y + places[i][1], width, height);
			const now = this._places.get(box) ?? 0;
			let next = places.findIndex((_, i) => (i < now || now < 0) && free(spot(i), EASE));
			if (next < 0 && now >= 0) next = free(spot(now), 1) ? now : places.findIndex((_, i) => free(spot(i), 1));
			this._places.set(box, next);
			if (box.isVisible !== next >= 0) box.isVisible = next >= 0;
			if (next < 0) continue;
			box.linkOffsetX = Math.round(places[next][0]);
			box.linkOffsetY = places[next][1];
			taken.push(spot(next));
			fade(box, clearance(spot(next), covers));
		}
	}

	public dispose(): void {
		this.texture.dispose();
	}

	/** Where the thing a label belongs to appears on screen, or null behind the camera. */
	private _pointOf(box: Rectangle): { x: number; y: number } | null {
		const mesh = box.linkedMesh as AbstractMesh | null;
		if (!mesh) return null;
		const height = this.texture.idealHeight;
		const width = height * this._scene.getEngine().getScreenAspectRatio();
		const p = Vector3.TransformCoordinates(mesh.getBoundingInfo().boundingSphere.centerWorld, this._scene.getTransformMatrix());
		return p.z < 0 || p.z > 1 ? null : { x: (p.x * 0.5 + 0.5) * width, y: (0.5 - p.y * 0.5) * height };
	}

	private _widthOf(value: string, font: string): number {
		const key = font + value;
		let width = this._widths.get(key);
		if (width === undefined) {
			if (this._pen) this._pen.font = font;
			width = Math.ceil(this._pen?.measureText(value).width ?? value.length * 8);
			this._widths.set(key, width);
		}
		return width;
	}

	/** An empty picture inside a label, measured from its top left corner. */
	private _picture(box: Rectangle, left: number, top: number, width: number, height: number): Image {
		const image = new Image();
		image.left = `${left}px`;
		image.top = `${top}px`;
		image.width = `${width}px`;
		image.height = `${height}px`;
		image.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_LEFT;
		image.verticalAlignment = Control.VERTICAL_ALIGNMENT_TOP;
		box.addControl(image);
		return image;
	}

	private _show(image: Image, drawing: string): void {
		if (this._wanted.get(image) === drawing) return;
		this._wanted.set(image, drawing);
		pictureOf(drawing).then((src) => { if (this._wanted.get(image) === drawing) image.source = src; }, () => {});
	}

	private _box(mesh: AbstractMesh, offsetY: number): Rectangle {
		const box = new Rectangle();
		box.isHitTestVisible = false;
		this.texture.addControl(box);
		box.linkWithMesh(mesh);
		box.linkOffsetY = offsetY;
		return box;
	}
}
