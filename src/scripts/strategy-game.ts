import "@babylonjs/core/Culling/ray";
import "@babylonjs/core/Meshes/instancedMesh";
import "@babylonjs/core/Rendering/outlineRenderer"; // draws the province highlight

import { WarmUp } from "../game/warm-up";
import { Scene } from "@babylonjs/core/scene";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { InstancedMesh } from "@babylonjs/core/Meshes/instancedMesh";
import { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { Material } from "@babylonjs/core/Materials/material";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { UniversalCamera } from "@babylonjs/core/Cameras/universalCamera";
import { VertexBuffer } from "@babylonjs/core/Buffers/buffer";
import { Vector3, Vector4 } from "@babylonjs/core/Maths/math.vector";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { PointerEventTypes, PointerInfo } from "@babylonjs/core/Events/pointerEvents";

import { IScript, nodeFromScene, visibleAsNumber } from "babylonjs-editor-tools";

import { worldData } from "../data/world-data";
import { Army, BuildKind, COSTS, MAP_SCALE, PeaceOffer, Province, Simulation, War, fmtMen, formatDate, pairKey } from "../game/sim";
import { RealmAI } from "../game/ai";
import { clearGame, loadGame, storeGame, storeRuler } from "../game/save";
import type { FloatArray } from "@babylonjs/core/types";
import type { Identity, Title } from "../game/heraldry";
import { ArmyCounter, CityTag, MapLabels, NameLabel } from "../game/map-labels";
import { RealmNames, middleOf } from "../game/realm-names";
import { provinceTint } from "../game/map-modes";
import { Atmosphere } from "../game/atmosphere";
import { Graphics } from "../game/graphics";
import { seasonOf } from "../game/seasons";
import { highestLand, landHeight, shapeLand } from "../game/relief";
import { swell } from "../game/waves";
import { RealmBand } from "../game/realm-band";
import { Scenery } from "../game/scenery";
import { Towns } from "../game/settlements";
import { BURNT, Country } from "../game/country";
import { Citizens } from "../game/citizens";
import { Life } from "../game/life";
import { Campaign, Post } from "../game/campaign";
import { plantTrees } from "../game/trees";
import { onTheWay } from "../game/crossings";
import { ARMY_SHIP, MapTraffic, trueSize, type Fleet } from "../game/map-traffic";
import { groundPictures } from "../game/ground";
import { slim } from "../game/lean";
import { Meadow } from "../game/meadow";
import { GameState, MapMode, PactKind, PanelId, uiState } from "../game/ui-state";
import { heading } from "../game/heading";

/** How long a day lasts at each speed: a second is 1, 5 or 15 minutes, 1 hour or 6 hours. Goes with MINUTES in hud.tsx. */
const MS_PER_DAY = [0, 1440000, 288000, 96000, 24000, 4000];
/** How fast the weather moves on at each speed. */
const WEATHER_PACE = [0, 1, 1, 1.3, 2, 4];
/** Average colour of the painted land under the tints. */
const TERRAIN = [0.45, 0.43, 0.25];
const MARKER_Y = 20;
/** Time a frame spends on building the map, in milliseconds, and the part of the loading bar that this fills. */
const BUILD_SHARE = 16, BUILT = 0.4;
/** Layer mask of a camera that shows everything, as Babylon sets it. */
const SEES_ALL = 0x0fffffff;

const MAP_MODES: MapMode[] = ["political", "diplomatic", "development", "terrain"];
/** Of the view with Q and E, in radians a second. */
const TURN_SPEED = 1.5;
const PANEL_KEYS: Record<string, PanelId> = { r: "realm", a: "armies", d: "diplomacy", c: "wars", l: "ledger", h: "chronicle" };
const NOTHING_BURNT = new Array<number>(BURNT * 4).fill(0);
const UNPAUSE_HINT = "Paused. Press Space to let time flow.";

interface ArmyView {
	mesh: InstancedMesh;
	/** Strung out into a column. */
	marching: boolean;
	/** Aboard its ships. */
	afloat: boolean;
	counter: ArmyCounter;
}

/** Height of the camera over the land when zoomed all the way in. */
const VISIT_HEIGHT = 2400; // of the camera when a search or a double-click goes to a place
const CLOSEST = 230;
/** From this height down the view leans towards the horizon. */
const TILTING = 6000;

/** Attached to the "StrategyGame" node: draws the simulation on the authored map and handles the player's input. */
export default class StrategyGame implements IScript {
	@nodeFromScene("StrategyCamera")
	private _camera: UniversalCamera | null = null;

	@visibleAsNumber("Pan speed", { min: 0.2, max: 4, step: 0.1 })
	private _panSpeed: number = 1;

	@visibleAsNumber("Min camera height", { min: 500, max: 4000, step: 100 })
	private _minHeight: number = 1400;

	@visibleAsNumber("Max camera height", { min: 6000, max: 25000, step: 500 })
	private _maxHeight: number = 15000;

	@visibleAsNumber("Territory opacity", { min: 0.1, max: 1, step: 0.05 })
	private _territoryAlpha: number = 0.5;

	private _scene: Scene;
	private _sim!: Simulation;
	private _ai!: RealmAI;
	private _labels: MapLabels | null = null;
	private _atmosphere: Atmosphere | null = null;
	private _traffic: MapTraffic | null = null;
	private _towns: Towns | null = null;
	private _country: Country | null = null;
	private _life: Life | null = null;
	private _citizens: Citizens | null = null;
	private _campaign: Campaign | null = null;
	private _graphics: Graphics | null = null;
	private _season = new Vector4(0, 0, 0, 0);
	private _saved: Simulation | null = null;

	private _provinceMeshes: Mesh[] = [];
	private _provinceIds = new Map<AbstractMesh, number>();
	private _armyIds = new Map<AbstractMesh, number>();
	private _realmMaterials: Material[] = [];
	private _neutralMaterial: Material | null = null;
	private _armyViews = new Map<number, ArmyView>();
	private _tints = new Map<string, Material>();
	/** A province has either a plate for its city or a plain name. */
	private _provinceLabels: (NameLabel | null)[] = [];
	private _cityTags: (CityTag | null)[] = [];
	private _realmNames: RealmNames | null = null;
	private _pools: Record<string, InstancedMesh[]> = {};

	private _started = false;
	private _speed = 0;
	private _lastSpeed = 1;
	/** How much of the current day has gone by, 0..1. Kept while paused and when the speed changes. */
	private _dayPart = 0;
	private _refreshIn = 0;
	private _mapMode: MapMode = "political";
	private _preview = -1;
	/** The coastline as drawn in the scene, to restore after a selection. */
	private _shoreColors: Float32Array | null = null;
	/** Province whose border is drawn in brass. */
	private _outlined = -1;
	/** Army models that wear another colour than the one they were made in, with their first vertex colours. */
	private _uniforms = new Map<Mesh, { color: string; made: FloatArray }>();
	/** Close up the colours of the realms lie more lightly over the land. */
	private _realmBand: RealmBand | null = null;
	private _scenery: Scenery | null = null;
	private _meadow: Meadow | null = null;
	private _airTime = 0;
	/** While the map is still being put together. */
	private _building: Generator<number | void> | null = null;
	/** Behind the loading screen everything is drawn once. */
	private _warmUp: WarmUp | null = null;
	private _winnerShown = false;
	private _fallShown = false;
	private _offerCooldown = new Map<number, number>();
	private _announced = 0;

	private _selectedProvince = -1;
	private _selectedArmy = -1;
	private _hovered = -1;
	private _hoveredArmy = -1;

	private _focusX = 0;
	private _focusZ = 0;
	private _height = 9000;
	/** How fast the view turns, eased so that it starts and stops softly. */
	private _turning = 0;
	private _targetHeight = 9000;
	private _keys = new Set<string>();
	private _flyTo: { x: number; z: number } | null = null;
	private _zoomAt: { x: number; y: number } | null = null;
	private _drag: { x: number; y: number; button: number; moved: boolean } | null = null;

	public constructor(public node: TransformNode) {
		this._scene = node.getScene();
	}

	public onStart(): void {
		if (!this._camera) {
			console.error("StrategyGame: no StrategyCamera in the scene.");
			return;
		}
		this._camera.inputs.clear();
		this._scene.activeCamera = this._camera;

		this._useSimulation(new Simulation());

		for (const p of this._sim.provinces) {
			const mesh = this._scene.getMeshByName(`Province_${p.id}`) as Mesh | null;
			if (!mesh) {
				console.error(`StrategyGame: Province_${p.id} is missing from the scene.`);
				return;
			}
			this._provinceMeshes.push(mesh);
			this._provinceIds.set(mesh, p.id);
		}
		this._neutralMaterial = this._scene.getMaterialByName("SC_Realm_None");
		// the scene file leaves out the material of a realm that holds no land in it
		this._realmMaterials = this._sim.realms.map((r) => {
			const name = `SC_Realm_${r.id}`;
			const material = this._scene.getMaterialByName(name) ?? this._neutralMaterial?.clone(name) ?? new StandardMaterial(name, this._scene);
			if (material instanceof StandardMaterial) material.diffuseColor = Color3.FromHexString(r.color);
			return material;
		});
		this._paintRealms();
		// beyond the atlas the sea just gets deeper
		const surround = this._scene.getMaterialByName("SC_Sea");
		if (surround instanceof StandardMaterial) surround.emissiveColor = Color3.FromHexString("#2c454d");

		this._scene.getMeshByName("ShippingLanes")?.setEnabled(false); // hidden for now; ships and sea crossings still follow them

		uiState.warmth = 0;
		// nothing is drawn of a map that is only half there
		this._scene.renderTargetsEnabled = this._scene.postProcessesEnabled = false;
		this._camera.layerMask = 0;
		this._building = this._layOut(this._camera);
	}

	/** Goes on with the building for as long as fits in a frame, so that the loading screen keeps moving. */
	private _goOn(steps: Generator<number | void>): void {
		const until = performance.now() + BUILD_SHARE;
		do {
			const { done, value } = steps.next();
			if (value) uiState.warmth = value * BUILT;
			if (!done) continue;
			this._building = null;
			this._scene.renderTargetsEnabled = this._scene.postProcessesEnabled = true;
			this._camera!.layerMask = SEES_ALL;
			break;
		} while (performance.now() < until);
		uiState.notify();
	}

	/** Puts everything on the map, in steps. Now and then a step says how much is done, 0..1. */
	private *_layOut(camera: UniversalCamera): Generator<number | void> {
		yield* shapeLand(this._scene);
		yield 0.4;
		plantTrees(this._scene);
		yield;
		this._realmBand = new RealmBand(this._scene, this._provinceMeshes, this._realmMaterials);
		yield;
		// all of these copy materials and models before the seasons change them
		this._towns = new Towns(this._scene, this._sim);
		yield 0.45;
		this._country = new Country(this._scene);
		yield;
		yield* this._country.settle(this._scene);
		yield 0.6;
		this._scenery = new Scenery(this._scene);
		yield* this._scenery.plant(this._scene);
		yield 0.7;
		this._campaign = new Campaign(this._scene, this._towns);
		yield* this._campaign.muster();
		yield 0.8;
		this._traffic = new MapTraffic(this._scene); // before the seasons change the material it copies
		yield;
		this._life = new Life(this._scene, [...this._towns.hearths, ...this._country.hearths], this._country.orchards);
		yield;
		this._citizens = new Citizens(this._scene, [...this._towns.quarters, ...this._country.quarters]);
		yield;
		this._atmosphere = new Atmosphere(this._scene, [...this._towns.lights, ...this._country.lights]);
		if (this._atmosphere.climate) this._country.climate = this._atmosphere.climate;
		yield 0.9;
		this._meadow = new Meadow(this._scene, groundPictures(this._scene).cover);
		yield;
		this._graphics = new Graphics(this._scene, camera, (detail, built) => {
			this._atmosphere?.setDetail(detail, built);
			for (const part of [this._meadow, this._scenery, this._country, this._life, this._citizens, this._campaign]) part?.setDetail(detail);
		});
		yield;
		this._labels = new MapLabels(this._scene);
		this._realmNames = new RealmNames(this._scene, this._sim);
		const capitals = new Set(this._sim.realms.map((r) => this._sim.capitalOf(r.id)));
		for (const p of this._sim.provinces) {
			const mesh = this._provinceMeshes[p.id];
			const city = capitals.has(p.id) || p.data.cities + p.data.ports + p.data.forts > 0;
			this._cityTags.push(city ? this._labels.tag(mesh, p.data.name, capitals.has(p.id), 32) : null);
			this._provinceLabels.push(city ? null : this._labels.name(mesh, p.data.name, 14, "#f3ecdc", 24));
		}

		yield;
		this._refreshMap();
		yield;
		// by a harbour, where there is some of everything
		const harbour = this._sim.provinces.find((p) => p.data.ports > 0 && p.data.cities > 0) ?? this._sim.provinces[0];
		this._focusX = this._worldX(harbour.data.x);
		this._focusZ = this._worldZ(harbour.data.y);
		this._updateCamera(1);
		this._warmUp = new WarmUp(this._scene);
		window.addEventListener("blur", this._onBlur);
		window.addEventListener("pagehide", this._onLeave);
		// on the window, not the canvas: shortcuts must keep working after a click on a panel
		window.addEventListener("keydown", this._onKeyDown);
		window.addEventListener("keyup", this._onKeyUp);
		this._canvas?.addEventListener("pointerleave", this._onPointerLeave);

		this._scene.onPointerObservable.add(this._onPointer);
	}

	public onUpdate(): void {
		if (this._building) this._goOn(this._building);
		if (this._building) return;
		if (!this._labels) {
			return;
		}
		const elapsed = this._scene.getEngine().getDeltaTime();
		if (this._warmUp) this._height = this._targetHeight = this._warmUp.height;
		else this._graphics?.update(elapsed, uiState.blocked);
		const dt = Math.min(100, elapsed);

		if (this._started && this._speed > 0 && !uiState.blocked) {
			this._dayPart += dt / MS_PER_DAY[this._speed];
			while (this._hourPart >= 1) {
				this._sim.tick();
				this._ai.update();
				if (this._sim.hour % 24 === 0) {
					this._dayPart -= 1;
					this._autosave();
				}
			}
		}

		if (this._sim.mapDirty) this._refreshMap();
		this._updateCamera(dt);
		this._syncArmies(dt);
		this._syncMarkers();
		this._syncLabels();
		if (this._traffic && this._atmosphere) {
			this._traffic.season = this._atmosphere.season;
			this._traffic.sky = this._atmosphere;
		}
		this._traffic?.update(dt, this._sim, this._height, this._focusX, this._focusZ);
		this._enliven(dt);
		this._labels.fit();
		this._announce();

		this._refreshIn -= dt;
		if (this._refreshIn <= 0) {
			this._refreshIn = 200;
			this._refreshUI();
		}
		if (this._warmUp) this._warm(this._warmUp);
	}

	private _warm(warmUp: WarmUp): void {
		const done = warmUp.step();
		uiState.warmth = done ? 1 : BUILT + (1 - BUILT) * warmUp.progress;
		uiState.notify();
		if (!done) return;
		slim(this._scene);
		this._warmUp = null;
		this._height = this._targetHeight = 9000;
		this._focusX = this._focusZ = 0;
		void this._showStart();
	}

	public onStop(): void {
		this._building = this._warmUp = null;
		this._scene.onPointerObservable.removeCallback(this._onPointer);
		window.removeEventListener("keydown", this._onKeyDown);
		window.removeEventListener("keyup", this._onKeyUp);
		window.removeEventListener("blur", this._onBlur);
		window.removeEventListener("pagehide", this._onLeave);
		this._canvas?.removeEventListener("pointerleave", this._onPointerLeave);
		this._onLeave();
		this._graphics?.dispose();
		this._graphics = null;
		for (const part of [this._traffic, this._life, this._citizens, this._campaign, this._country, this._towns, this._scenery, this._meadow, this._realmBand]) part?.dispose();
		this._scenery = this._meadow = this._realmBand = null;
		this._traffic = this._life = this._citizens = this._campaign = this._country = this._towns = null;
		this._atmosphere?.dispose();
		this._atmosphere = null;
		this._realmNames?.dispose();
		this._realmNames = null;
		this._labels?.dispose();
		this._labels = null;
		if (uiState.game === this._view) uiState.game = null;
		uiState.reset();
	}

	private get _canvas(): HTMLCanvasElement | null {
		return this._scene.getEngine().getRenderingCanvas();
	}

	/** What the interface reads: live getters, so it always sees the current game. */
	private _view: GameState = ((self: StrategyGame): GameState => ({
		get sim() { return self._sim; },
		get saved() { return self._saved; },
		get started() { return self._started; },
		get speed() { return self._speed; },
		get time() { return self._sim.day + self._dayPart; },
		get lastSpeed() { return self._lastSpeed; },
		get mapMode() { return self._mapMode; },
		get preview() { return self._preview; },
		get selectedProvince() { return self._selectedProvince; },
		get selectedArmy() { return self._selectedArmy; },
		get hoveredProvince() { return self._hovered; },
		get hoveredArmy() { return self._hoveredArmy; },
		get graphics() { return self._graphics!; },
		commands: {
			begin: (realm) => self._newGame(realm),
			resume: () => self._continue(),
			previewRealm: (realm) => self._previewRealm(realm),
			dress: (realm, identity) => self._dress(realm, identity),
			setSpeed: (speed) => self._setSpeed(speed),
			togglePause: () => self._togglePause(),
			openMenu: () => self._openMenu(),
			setGraphics: (choice) => { self._graphics?.choose(choice); uiState.notify(); },
			setMapMode: (mode) => self._setMapMode(mode),
			goTo: (province) => self._goTo(province),
			selectProvince: (province) => self._select(province, -1),
			selectArmy: (army, stay) => self._selectArmy(army, stay),
			visit: (province, army) => self._visit(province, army),
			clearSelection: () => self._select(-1, -1),
			build: (province, kind) => self._build(province, kind),
			merge: (army) => self._command(army, () => self._sim.merge(army)),
			split: (army) => self._command(army, () => self._sim.split(army)),
			halt: (army) => self._command(army, () => { army.path = []; army.progress = 0; }),
			disband: (army) => self._confirmDisband(army),
			declareWar: (realm) => self._confirmWar(realm),
			gift: (realm) => self._gift(realm),
			propose: (realm, kind) => self._propose(realm, kind),
			breakAlliance: (realm) => self._confirmBreak(realm),
			offerPeace: (war, kind) => self._confirmPeace(war, kind),
		},
	}))(this);

	// ---------- start & end ----------
	/** How much of the current hour has gone by; from 1 on the simulation is due. */
	private get _hourPart(): number {
		return this._dayPart * 24 - (this._sim.hour % 24);
	}

	/** The realms' colours on the map. They change with the banner the player makes. */
	private _paintRealms(): void {
		// the olive terrain shows through the tint, so the tint leans the other way until land and banner read as one colour
		const a = this._territoryAlpha;
		this._realmMaterials.forEach((m, i) => {
			if (!(m instanceof StandardMaterial)) return;
			m.alpha = a;
			const tint = Color3.FromHexString(this._sim.realms[i].color).asArray().map((c, k) => c * 0.3 + 0.7 * Math.max(0, Math.min(1, (c * 0.95 + 0.05 - (1 - a) * TERRAIN[k]) / a)));
			m.emissiveColor = Color3.FromArray(tint);
		});
	}

	/** Names and flags on the map, which follow the land and its holder. */
	private _nameMap(): void {
		this._realmNames?.refresh(this._sim);
		for (const p of this._sim.provinces) {
			const tag = this._cityTags[p.id];
			tag?.hold(this._sim.realms[p.controller] ?? null, tag.capital ? "Crown" : p.forts ? "Tower" : p.data.ports ? "Anchor" : "", this._started && p.controller === this._sim.player);
		}
	}

	private _dress(realm: number, identity: Identity | null): void {
		if (this._started || !this._sim.realms[realm]) return;
		this._sim.setIdentity(realm, identity);
		this._paintRealms();
		this._nameMap();
		uiState.notify();
	}

	/** The soldiers of a realm carry its colour in their model, in lighter and darker shades. */
	private _uniform(template: Mesh, realm: number): void {
		const color = this._sim.realms[realm].color, atlas = worldData.realms[realm].color;
		const worn = this._uniforms.get(template);
		if ((worn?.color ?? atlas) === color) return;
		const made = worn?.made ?? template.getVerticesData(VertexBuffer.ColorKind)?.slice();
		if (!made) return;
		const old = Color3.FromHexString(atlas).asArray(), next = Color3.FromHexString(color).asArray();
		const length = old.reduce((s, c) => s + c * c, 0);
		const colors = made.slice();
		for (let i = 0; i < made.length; i += 4) {
			const shade = old.reduce((s, c, k) => s + c * made[i + k], 0) / length;
			if (shade < 0.55 || old.some((c, k) => Math.abs(made[i + k] - c * shade) > 0.006)) continue;
			for (let k = 0; k < 3; k++) colors[i + k] = next[k] * shade;
		}
		template.setVerticesData(VertexBuffer.ColorKind, colors);
		this._uniforms.set(template, { color, made });
	}

	/** Takes the armies off the map; the next frame puts them back as they now are. */
	private _clearArmies(): void {
		for (const view of this._armyViews.values()) {
			view.counter.box.dispose();
			view.mesh.dispose();
		}
		this._armyViews.clear();
		this._armyIds.clear();
	}

	private _useSimulation(sim: Simulation): void {
		this._clearArmies(); // army ids start over in every game, so their meshes cannot be carried across
		this._offerCooldown.clear();
		this._sim = sim;
		this._ai = new RealmAI(sim);
		this._announced = sim.logCount;
		this._selectedArmy = this._selectedProvince = this._hovered = this._hoveredArmy = -1;
		this._speed = 0;
		this._dayPart = (sim.hour % 24) / 24;
		this._winnerShown = sim.winner >= 0; // a continued game has already announced its winner
		this._fallShown = false;
		this._paintRealms();
	}

	private _autosave = (): void => {
		if (this._started && this._sim.realms[this._sim.player]?.alive) storeGame(this._sim);
	};

	private _onLeave = (): void => {
		if (this._started && this._sim.realms[this._sim.player]?.alive) storeGame(this._sim, true);
	};

	private _onBlur = (): void => {
		// key releases are not reported to an unfocused window: without this the map keeps scrolling
		this._keys.clear();
		this._drag = null;
	};

	private _openMenu(): void {
		if (!this._started || uiState.blocked) return;
		this._autosave();
		uiState.showDialog({
			title: "Game menu",
			body: "Time stands still while this is open. The game saves itself every day in this browser.",
			menu: true,
			buttons: [
				{ label: "Resume", tone: "primary" },
				{ label: "Return to title screen", onClick: () => this._returnToTitle() },
			],
			onCancel: () => {},
		});
	}

	private _returnToTitle(): void {
		this._autosave();
		this._started = false;
		this._turning = 0;
		heading.set(0); // the title screen shows the whole map the right way up
		this._useSimulation(new Simulation());
		uiState.reset();
		this._setMapMode("political");
		void this._showStart();
	}

	private async _showStart(): Promise<void> {
		this._saved = await loadGame();
		if (!this._labels || this._started) return; // stopped in the meantime
		uiState.game = this._view;
		const largest = this._sim.realms.reduce((best, r) => (this._sim.ownedCount(r.id) > this._sim.ownedCount(best.id) ? r : best));
		this._previewRealm(this._saved ? this._saved.player : largest.id);
		uiState.notify();
	}

	/** Title screen: flies to a realm and lights up its land. */
	private _previewRealm(realm: number): void {
		if (this._started || this._sim.realms[this._preview]?.arms) return; // the player is making a ruler for this one
		this._preview = realm;
		const owned = this._sim.provinces.filter((p) => p.owner === realm);
		if (owned.length) {
			const xs = owned.map((p) => p.data.x), ys = owned.map((p) => p.data.y);
			const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
			const middle = middleOf(this._sim.provinces, realm)!.data;
			this._flyTo = { x: this._worldX(middle.x), z: this._worldZ(middle.y) };
			// the lists on both sides leave a bit less than half of the width for the map
			const aspect = this._scene.getEngine().getAspectRatio(this._camera!);
			const extent = Math.max(bottom - top, (right - left) / (aspect * 0.42), 220) * MAP_SCALE;
			this._targetHeight = Math.max(4200, Math.min(this._maxHeight * 0.8, (extent * 0.62) / Math.tan(this._camera!.fov / 2)));
		}
		this._refreshOverlays();
		uiState.notify();
	}

	private _newGame(realm: number): void {
		if (this._started || !this._sim.realms[realm]?.alive) return;
		if (!this._saved) {
			this._crown(realm);
			return;
		}
		uiState.showDialog({
			title: "Replace your saved game?",
			body: `You have a saved game as ${this._saved.realmName(this._saved.player)}, ${formatDate(this._saved.day)}. There is one save slot, so starting over as ${this._sim.realmName(realm)} erases it.`,
			realm,
			buttons: [
				{ label: "Start new game", tone: "danger", onClick: () => this._crown(realm) },
				{ label: "Keep my save" },
			],
			onCancel: () => {},
		});
	}

	/** Starts a new game; a ruler the player made is remembered for the next one. */
	private _crown(realm: number): void {
		const { ruler, name, land, arms } = this._sim.realms[realm];
		if (ruler && arms) {
			storeRuler({ ruler, title: name.slice(0, name.indexOf(" ")) as Title, land, arms });
			this._sim.addLog(`${ruler} now rules ${land}.`, "good", this._sim.capitalOf(realm));
			this._clearArmies(); // they were already waiting in the old colour
		}
		this._begin(realm);
	}

	private _continue(): void {
		const saved = this._saved;
		if (this._started || !saved) return;
		this._useSimulation(saved);
		this._begin(saved.player);
	}

	private _begin(realm: number): void {
		this._sim.player = realm;
		this._started = true;
		this._saved = null;
		this._preview = -1;
		this._targetHeight = 5200;
		const cap = this._sim.capitalOf(realm);
		this._flyToProvince(cap);
		this._selectedProvince = cap;
		this._refreshMap();
		uiState.showToast(UNPAUSE_HINT, "info", 6000);
		this._refreshUI();
	}

	private _checkEnd(): void {
		const sim = this._sim;
		if (!sim.realms[sim.player].alive) {
			if (this._fallShown) return;
			this._fallShown = true;
			this._setSpeed(0);
			clearGame();
			uiState.showDialog({
				title: "Your realm has fallen",
				body: `${sim.realms[sim.player].name} lost its last province on ${formatDate(sim.day)}.`,
				realm: sim.player,
				buttons: [{ label: "Start a new game", tone: "primary", onClick: () => this._returnToTitle() }, { label: "Watch the world go on" }],
			});
		} else if (sim.winner >= 0 && !this._winnerShown) {
			this._winnerShown = true;
			this._setSpeed(0);
			const won = sim.winner === sim.player;
			uiState.showDialog({
				title: won ? "Sultan of Sultans" : "The world has a master",
				body: `${sim.realmName(sim.winner)} dominates the known world as of ${formatDate(sim.day)}.`,
				realm: sim.winner,
				buttons: [{ label: "Keep playing", tone: "primary" }],
				onCancel: () => {},
			});
		}
	}

	// ---------- time ----------
	private _setSpeed(speed: number): void {
		if (!this._started) return;
		if (speed > 0) this._lastSpeed = speed;
		this._speed = speed;
		uiState.notify();
	}

	private _togglePause(): void {
		this._setSpeed(this._speed ? 0 : this._lastSpeed);
	}

	/** Bad news about the player's own realm is easy to miss in the chronicle, so it is also shown on the map. */
	private _announce(): void {
		const { log, logCount } = this._sim;
		const fresh = log.slice(Math.max(0, log.length - (logCount - this._announced)));
		this._announced = logCount;
		if (!this._started) return;
		const bad = fresh.filter((l) => l.tone === "bad").pop();
		if (bad) uiState.showToast(bad.text, "bad", 4500);
	}

	// ---------- camera ----------
	private _worldX(px: number): number {
		return (px - worldData.width / 2) * MAP_SCALE;
	}

	private _worldZ(py: number): number {
		return (worldData.height / 2 - py) * MAP_SCALE;
	}

	private _flyToProvince(id: number): void {
		const p = this._sim.provinces[id].data;
		this._zoomAt = null;
		this._flyTo = { x: this._worldX(p.x), z: this._worldZ(p.y) };
	}

	private _goTo(province: number): void {
		if (!this._started || uiState.blocked) return;
		this._flyToProvince(province);
		this._select(province, -1);
	}

	/** Goes to a place and close enough to see what is there. */
	private _visit(province: number, army?: Army): void {
		if (!this._started || uiState.blocked) return;
		this._targetHeight = Math.min(this._targetHeight, VISIT_HEIGHT);
		if (army) this._selectArmy(army);
		else this._goTo(province);
	}

	private _selectArmy(army: Army, stay = false): void {
		if (!this._sim.armies.includes(army)) return;
		if (!stay) {
			this._flyToProvince(army.province);
			// on the march it may be far from the province it left
			const at = this._armyViews.get(army.id)?.mesh.position;
			if (at) this._flyTo = { x: at.x, z: at.z };
		}
		this._select(-1, army.id);
	}

	private _select(province: number, army: number): void {
		this._selectedProvince = province;
		this._selectedArmy = army;
		this._refreshOverlays();
		uiState.notify();
	}

	/** Where the ray through a screen point meets the map plane. */
	private _groundAt(x: number, y: number): Vector3 | null {
		this._camera!.getViewMatrix(true);
		const ray = this._scene.createPickingRay(x, y, null, this._camera);
		if (ray.direction.y > -0.05) return null;
		return ray.origin.add(ray.direction.scale(-ray.origin.y / ray.direction.y));
	}

	/** Moves the view to the right and ahead, as the player sees it. */
	private _pan(right: number, ahead: number): void {
		const { x, y } = heading.ahead;
		this._focusX += right * y + ahead * x;
		this._focusZ += ahead * y - right * x;
	}

	private _updateCamera(dt: number): void {
		const pan = this._height * 0.0011 * dt * this._panSpeed;
		if (this._started) {
			if (["w", "s", "arrowup", "arrowdown", "arrowleft", "arrowright"].some((k) => this._keys.has(k))) this._zoomAt = this._flyTo = null;
			const held = (a: string, b = a) => Number(this._keys.has(a) || this._keys.has(b));
			this._pan((held("arrowright") - held("arrowleft")) * pan, (held("w", "arrowup") - held("s", "arrowdown")) * pan);
			const turn = uiState.blocked ? 0 : held("e") - held("q");
			if (turn) this._zoomAt = null; // it would turn around the pointer instead of the middle
			this._turning += (turn * TURN_SPEED - this._turning) * (1 - Math.exp(-dt * 0.012));
			if (!turn && Math.abs(this._turning) < 0.01) this._turning = 0;
			if (this._turning) heading.set(heading.turn + (this._turning * dt) / 1000);
		}
		if (this._flyTo) {
			const t = 1 - Math.exp(-dt * 0.009);
			this._focusX += (this._flyTo.x - this._focusX) * t;
			this._focusZ += (this._flyTo.z - this._focusZ) * t;
			if (Math.hypot(this._flyTo.x - this._focusX, this._flyTo.z - this._focusZ) < this._height * 0.002) this._flyTo = null;
		}
		const anchor = this._zoomAt;
		const before = anchor && this._groundAt(anchor.x, anchor.y);
		this._height += (this._targetHeight - this._height) * Math.min(1, dt * 0.008);
		if (Math.abs(this._targetHeight - this._height) < 1) {
			this._height = this._targetHeight;
			this._zoomAt = null;
		}
		this._placeCamera();
		// keep the point under the cursor in place while zooming
		const after = before && this._groundAt(anchor.x, anchor.y);
		if (before && after) {
			this._focusX += before.x - after.x;
			this._focusZ += before.z - after.z;
			this._placeCamera();
		}
		this._atmosphere?.update(dt, this._camera!.position, this._height, seasonOf(this._sim.day + this._dayPart, this._season), this._dayPart, this._speed > 3, this._sim.day + this._dayPart, this._started && !uiState.blocked ? WEATHER_PACE[this._speed] : 0);
	}

	/** Horizontal distance from the focus point back to the camera: closer to the ground the view tilts towards the horizon. */
	private _setback(height: number): number {
		const between = (low: number, high: number) => Math.max(0, Math.min(1, Math.log(height / low) / Math.log(high / low)));
		const smooth = (t: number) => t * t * (3 - 2 * t);
		// looking down on the whole map, tilting below TILTING, and at the lowest just short of showing the horizon
		return height * (0.75 - 0.6 * smooth(between(TILTING, this._maxHeight)) + 0.7 * smooth(1 - between(this._minHeight, TILTING)) + 0.45 * (1 - between(CLOSEST, this._minHeight)));
	}

	/**
	 * Stops panning before the empty sea beyond the map takes over the screen. The map's edges may come in as far as the
	 * panels reach (top bar, selection card and events at the bottom), so no province is stuck underneath them.
	 */
	private _clampFocus(): void {
		const camera = this._camera!;
		// zooming in is measured from where it will end, or the first moments would push the view away from its goal
		const height = Math.min(this._height, this._targetHeight);
		const back = this._setback(height);
		const lens = Math.tan(camera.fov / 2);
		const pitch = Math.atan2(height, back);
		/** Ground distance from the focus point to what is seen at a screen height (0 = top, 1 = bottom), straight ahead. */
		const reach = (screenY: number) => height / Math.tan(pitch + Math.atan((screenY * 2 - 1) * lens)) - back;
		const halfW = (worldData.width * MAP_SCALE) / 2;
		const halfH = (worldData.height * MAP_SCALE) / 2;
		const side = Math.hypot(height, back) * 2 * lens * this._scene.getEngine().getAspectRatio(camera) * 0.26;
		const front = reach(this._started ? 0.07 : 0), behind = -reach(this._started ? 0.7 : 1);
		const { x, y } = heading.ahead;
		/** How far the view reaches to one side of the map, given how much that side lies ahead and across. */
		const seen = (ahead: number, across: number) => Math.abs(ahead) * (ahead > 0 ? front : behind) + Math.abs(across) * side;
		this._focusX = Math.max(Math.min(0, seen(-x, y) - halfW), Math.min(Math.max(0, halfW - seen(x, y)), this._focusX));
		this._focusZ = Math.max(Math.min(0, seen(-y, x) - halfH), Math.min(Math.max(0, halfH - seen(y, x)), this._focusZ));
	}

	private _placeCamera(): void {
		this._clampFocus();
		const camera = this._camera!;
		// close to the ground the camera rises and falls with the land it looks at
		const near = Math.max(0, Math.min(1, (this._minHeight - this._height) / (this._minHeight - CLOSEST)));
		const back = this._setback(this._height);
		const land = near ? near * highestLand(this._focusX, this._focusZ, 60) : 0;
		const eyeX = this._focusX - heading.ahead.x * back, eyeZ = this._focusZ - heading.ahead.y * back;
		const y = Math.max(this._height + land, near ? near * (highestLand(eyeX, eyeZ, 60) + 90) : 0);
		camera.position.set(eyeX, y, eyeZ);
		camera.setTarget(new Vector3(this._focusX, land, this._focusZ));
	}

	private _centimetersPerPixel(): number {
		const engine = this._scene.getEngine();
		const cssHeight = engine.getRenderHeight() * engine.getHardwareScalingLevel();
		const distance = Vector3.Distance(this._camera!.position, new Vector3(this._focusX, 0, this._focusZ));
		return (2 * distance * Math.tan(this._camera!.fov / 2)) / cssHeight;
	}

	// ---------- input ----------
	private _onPointer = (info: PointerInfo): void => {
		if (uiState.blocked) return;
		const event = info.event as PointerEvent;
		switch (info.type) {
			case PointerEventTypes.POINTERDOWN:
				this._drag = { x: event.clientX, y: event.clientY, button: event.button, moved: false };
				// a drag that ends over a panel still has to end
				try {
					this._canvas?.setPointerCapture(event.pointerId);
				} catch {
					// the pointer is already gone: nothing to capture
				}
				break;
			case PointerEventTypes.POINTERMOVE: {
				const d = this._drag;
				if (d) {
					const dx = event.clientX - d.x;
					const dy = event.clientY - d.y;
					if (!d.moved && Math.hypot(dx, dy) < 6) return;
					d.moved = true;
					d.x = event.clientX;
					d.y = event.clientY;
					if (d.button !== 2) {
						this._zoomAt = this._flyTo = null;
						const scale = this._centimetersPerPixel();
						this._pan(-dx * scale, dy * scale);
					}
					this._setHover(-1, -1);
				} else this._hover();
				break;
			}
			case PointerEventTypes.POINTERUP: {
				const d = this._drag;
				this._drag = null;
				if (!d || (d.moved && d.button !== 2)) return;
				if (!this._started) {
					const realm = this._sim.provinces[this._pickProvince()]?.owner ?? -1;
					if (realm >= 0) this._previewRealm(realm);
				} else if (d.button === 2) this._orderAtPointer();
				else if (d.button === 0) this._selectAtPointer();
				break;
			}
			case PointerEventTypes.POINTERWHEEL: {
				const delta = (info.event as unknown as WheelEvent).deltaY;
				this._flyTo = null;
				this._zoomAt = { x: this._scene.pointerX, y: this._scene.pointerY };
				this._targetHeight = Math.max(CLOSEST, Math.min(this._maxHeight, this._targetHeight * Math.exp(Math.max(-120, Math.min(120, delta)) * 0.0016)));
				break;
			}
		}
	};

	private _onPointerLeave = (): void => {
		this._setHover(-1, -1);
	};

	private _onKeyUp = (event: KeyboardEvent): void => {
		this._keys.delete(event.key.toLowerCase());
	};

	private _onKeyDown = (event: KeyboardEvent): void => {
		if (event.ctrlKey || event.metaKey || event.altKey) return;
		const key = event.key.toLowerCase();
		const target = event.target as HTMLElement | null;
		if (target?.closest?.("input")) return; // somebody is typing a name
		// a control reached with Tab keeps its own keys
		if ((key === " " || key === "enter") && target?.closest?.("button, input, select")) return;
		if (key === " " || key.startsWith("arrow")) event.preventDefault();
		if (this._keys.has(key)) return;
		this._keys.add(key);
		if (uiState.blocked) {
			if (key === "escape") uiState.cancelDialog();
			return;
		}
		if (!this._started) return;
		if (key === " ") this._togglePause();
		else if (key >= "1" && key <= "5") this._setSpeed(Number(key));
		else if (key === "+" || key === "=") this._setSpeed(Math.min(5, (this._speed || this._lastSpeed) + 1));
		else if (key === "-") this._setSpeed(Math.max(1, (this._speed || this._lastSpeed) - 1));
		else if (key === "m") this._setMapMode(MAP_MODES[(MAP_MODES.indexOf(this._mapMode) + 1) % MAP_MODES.length]);
		else if (key === "o") uiState.toggleOutliner();
		else if (key === "f" || key === "/") {
			event.preventDefault(); // the letter would land in the search line
			this._keys.delete(key); // and its release is not heard there
			uiState.find(true);
		}
		else if (PANEL_KEYS[key]) uiState.togglePanel(PANEL_KEYS[key]);
		else if (key === "escape") {
			if (uiState.panel) uiState.closePanel();
			else if (this._selectedArmy >= 0 || this._selectedProvince >= 0) this._select(-1, -1);
			else this._openMenu();
		}
	};

	private _pickArmy(): Army | null {
		const hit = this._scene.pick(this._scene.pointerX, this._scene.pointerY, (m) => this._armyIds.has(m));
		const id = hit?.pickedMesh ? this._armyIds.get(hit.pickedMesh) : this._armyAround();
		return this._sim.armies.find((a) => a.id === id) ?? null;
	}

	/** The army on whose ground the pointer is, between the men. */
	private _armyAround(): number | undefined {
		for (const [mesh, id] of this._armyIds) {
			if (!mesh.isEnabled()) continue;
			const { origin, direction } = this._scene.createPickingRay(this._scene.pointerX, this._scene.pointerY, mesh.getWorldMatrix(), this._camera);
			const { minimum, maximum } = mesh.getBoundingInfo().boundingBox;
			const t = (4 - origin.y) / direction.y, x = origin.x + direction.x * t, z = origin.z + direction.z * t;
			if (t > 0 && x > minimum.x && x < maximum.x && z > minimum.z && z < maximum.z) return id;
		}
	}

	private _pickProvince(): number {
		const hit = this._scene.pick(this._scene.pointerX, this._scene.pointerY, (m) => this._provinceIds.has(m));
		return hit?.pickedMesh ? this._provinceIds.get(hit.pickedMesh)! : -1;
	}

	private _selectAtPointer(): void {
		const army = this._pickArmy();
		if (army) this._select(-1, army.id);
		else this._select(this._pickProvince(), -1);
	}

	private _orderAtPointer(): void {
		const army = this._sim.armies.find((a) => a.id === this._selectedArmy);
		if (!army || army.realm !== this._sim.player) return;
		const target = this._pickProvince();
		if (target < 0) return;
		if (army.inBattle || army.retreating) uiState.showToast(army.inBattle ? "This army is locked in battle." : "This army is retreating.", "bad");
		else if (!this._sim.order(army, target)) uiState.showToast(this._sim.canEnter(army.realm, target) ? "No route. Sea crossings need a shipping lane." : `No military access to ${this._sim.realmName(this._sim.provinces[target].controller)}. You can only enter allied land or land you are at war with.`, "bad", 4000);
		uiState.notify();
	}

	private _hover(): void {
		const army = this._pickArmy();
		this._setHover(army ? army.province : this._pickProvince(), army?.id ?? -1);
	}

	private _setHover(province: number, army: number): void {
		if (province === this._hovered && army === this._hoveredArmy) return;
		this._hovered = province;
		this._hoveredArmy = army;
		this._refreshOverlays();
		uiState.notify();
	}

	private _setMapMode(mode: MapMode): void {
		this._mapMode = mode;
		this._paintProvinces();
		uiState.notify();
	}

	// ---------- map ----------
	private _refreshMap(): void {
		const sim = this._sim;
		sim.mapDirty = false;
		this._realmBand?.refresh(sim);
		this._paintProvinces();
		this._recolorBorders();
		this._refreshOverlays();

		this._nameMap();
	}

	private _paintProvinces(): void {
		for (const p of this._sim.provinces) {
			const tint = provinceTint(this._sim, this._mapMode, p);
			const material = tint ? this._tint(tint) : p.controller >= 0 ? this._realmMaterials[p.controller] : this._neutralMaterial;
			const mesh = this._provinceMeshes[p.id];
			if (mesh.material !== material) mesh.material = material;
		}
	}

	private _tint(color: string): Material | null {
		let material = this._tints.get(color) ?? null;
		if (!material && this._neutralMaterial instanceof StandardMaterial) {
			const copy = this._neutralMaterial.clone(`SC_Tint_${color}`);
			copy.alpha = 0.6;
			copy.diffuseColor = copy.emissiveColor = Color3.FromHexString(color);
			this._tints.set(color, (material = copy));
		}
		return material ?? this._neutralMaterial;
	}

	private _recolorBorders(): void {
		const mesh = this._scene.getMeshByName("ProvinceBorders") as Mesh | null;
		const colors = mesh?.getVerticesData(VertexBuffer.ColorKind);
		if (!mesh || !colors) return;
		this._shoreColors ??= Float32Array.from(colors);
		const provinces = this._sim.provinces;
		const selected = (this._outlined = this._started ? this._selectedProvince : -1);
		for (const [a, b, start, count] of worldData.borders) {
			const chosen = selected >= 0 && (a === selected || b === selected);
			if (!chosen && (a < 0 || b < 0)) {
				for (let i = start * 4; i < (start + count) * 4; i++) colors[i] = this._shoreColors[i];
				continue;
			}
			const c = chosen ? [1, 0.83, 0.48, 1] : provinces[a].controller !== provinces[b].controller ? [0.08, 0.06, 0.05, 0.9] : [0.1, 0.1, 0.1, 0.28];
			for (let i = start; i < start + count; i++) for (let k = 0; k < 4; k++) colors[i * 4 + k] = c[k];
		}
		mesh.setVerticesData(VertexBuffer.ColorKind, colors, true);
	}

	private _refreshOverlays(): void {
		if (this._outlined !== (this._started ? this._selectedProvince : -1)) this._recolorBorders();
		this._provinceMeshes.forEach((mesh, id) => {
			// choosing a Sultan puts every other realm in shadow
			const shaded = !this._started && this._preview >= 0 && this._sim.provinces[id].owner !== this._preview;
			const selected = this._started && id === this._selectedProvince;
			mesh.renderOverlay = shaded || selected || id === this._hovered;
			mesh.overlayColor = shaded ? Color3.Black() : Color3.White();
			mesh.overlayAlpha = shaded ? (id === this._hovered ? 0.3 : 0.45) : selected ? 0.1 : 0.08;
		});
	}

	private _syncArmies(dt: number): void {
		const sim = this._sim;
		const alive = new Set(sim.armies.map((a) => a.id));
		for (const [id, view] of this._armyViews) {
			if (alive.has(id)) continue;
			this._armyIds.delete(view.mesh);
			view.counter.box.dispose();
			view.mesh.dispose();
			this._armyViews.delete(id);
			this._atmosphere?.touch();
		}

		const scale = Math.max(1, Math.min(4.2, this._height / 2600)) * trueSize(this._height);
		const glide = 1 - Math.exp(-dt * 0.012);
		const slots = new Map<number, number>();
		const fleets: Fleet[] = [];
		for (const army of sim.armies) {
			let view = this._armyViews.get(army.id);
			const marching = army.path.length > 0 && army.edgeHours > 0 && !army.inBattle;
			const fresh = !view;
			const step = army.path.length && army.edgeHours > 0 ? onTheWay(army.province, army.path[0], (army.progress + this._hourPart) / army.edgeHours) : null;
			const afloat = !!step?.afloat && !army.inBattle;
			const size = afloat ? Math.max(1.3, scale) : scale;
			if (!view) {
				const mesh = this._muster(army, marching, afloat);
				if (!mesh) continue;
				view = { mesh, marching, afloat, counter: this._labels!.counter(mesh, sim.realms[army.realm]) };
				this._armyViews.set(army.id, view);
				this._armyIds.set(mesh, army.id);
			} else if (view.marching !== marching || view.afloat !== afloat) {
				// falls in for the march, goes aboard, or forms its line again
				const mesh = this._muster(army, marching, afloat);
				if (mesh) {
					mesh.position.copyFrom(view.mesh.position);
					mesh.scaling.copyFrom(view.mesh.scaling);
					mesh.rotation.copyFrom(view.mesh.rotation);
					mesh.isVisible = view.mesh.isVisible;
					view.counter.box.linkWithMesh(mesh);
					this._armyIds.delete(view.mesh);
					this._armyIds.set(mesh, army.id);
					view.mesh.dispose();
					view.mesh = mesh;
				}
				view.marching = marching;
				view.afloat = afloat;
			}
			// at rest the men look at the player; in battle the lines face each other
			let yaw = Math.PI + 0.25;
			const from = sim.provinces[army.province].data;
			let x = this._worldX(from.lx);
			let z = this._worldZ(from.ly);
			if (step) ({ x, z, yaw } = step);
			else {
				const slot = slots.get(army.province) ?? 0;
				slots.set(army.province, slot + 1);
				x += slot * 110 * scale;
				if (army.inBattle) yaw = slot % 2 ? -Math.PI / 2 : Math.PI / 2;
			}
			const { mesh } = view;
			// new orders and battles change where an army belongs: it marches there instead of jumping
			if (!fresh && mesh.isVisible && Math.hypot(x - mesh.position.x, z - mesh.position.z) > 0.5) {
				x = mesh.position.x + (x - mesh.position.x) * glide;
				z = mesh.position.z + (z - mesh.position.z) * glide;
			}
			if (mesh.isVisible !== this._started || mesh.position.x !== x || mesh.position.z !== z || mesh.scaling.x !== size) {
				mesh.isVisible = this._started; // the title screen shows realms, not armies
				mesh.position.set(x, 14 + landHeight(x, z), z);
				mesh.scaling.setAll(size);
				this._atmosphere?.touch();
			}
			mesh.position.y = (afloat ? 18 : 14) + landHeight(x, z) + swell.lift(x, z); // crossing the sea it rides on the waves
			mesh.rotation.z = afloat ? Math.sin(performance.now() * 0.0009 + army.id) * 0.04 : 0;
			const swing = Math.atan2(Math.sin(yaw - mesh.rotation.y), Math.cos(yaw - mesh.rotation.y));
			if (Math.abs(swing) > 0.002) {
				mesh.rotation.y += fresh ? swing : swing * glide * 0.6;
				this._atmosphere?.touch();
			}
			if (afloat && mesh.isVisible) fleets.push({ x, z, yaw: mesh.rotation.y, size, escorts: Math.floor(army.men / 4000) });
			view.counter.set({
				men: fmtMen(army.men),
				strength: army.men / Math.max(1, army.max),
				morale: army.morale,
				selected: army.id === this._selectedArmy,
				edge: army.realm === sim.player ? "#f0e9d9" : sim.hostile(sim.player, army.realm) ? "#e0644a" : "#93703a",
			});
		}
		if (this._traffic) this._traffic.fleets = fleets;
	}

	private _muster(army: Army, marching: boolean, afloat: boolean): InstancedMesh | null {
		const template = this._scene.getMeshByName(afloat ? ARMY_SHIP : `${marching ? "ArmyColumn" : "Army"}_${army.realm}`) as Mesh | null;
		if (!template) return null;
		if (!afloat) this._uniform(template, army.realm);
		const mesh = template.createInstance(`ArmyUnit_${army.id}`);
		mesh.parent = null; // the template is parked far below the map
		mesh.isPickable = true;
		return mesh;
	}

	/** Moves everything on the map that has no part in the rules. */
	private _enliven(dt: number): void {
		const air = this._atmosphere;
		if (!air || !this._towns || !this._country || !this._life) return;
		const step = Math.max(0, air.time - this._airTime);
		this._airTime = air.time;
		this._towns.time = air.time;
		if (this._towns.update(dt, this._sim)) {
			this._life.kindle([...this._towns.hearths, ...this._country.hearths]);
			this._citizens?.settle([...this._towns.quarters, ...this._country.quarters]);
		}
		this._country.update(air.time, step, dt, this._height, air.season, this._campaign?.burnt ?? NOTHING_BURNT);
		this._meadow?.update(air.time, this._height, this._focusX, this._focusZ, air.season, this._campaign?.burnt ?? NOTHING_BURNT);
		this._life.update(step, this._height, this._focusX, this._focusZ, air.season, air.dark);
		this._citizens?.update(air.time, this._height, this._focusX, this._focusZ, air.season.w, (x) => air.darkAt(x));
		const posts: Post[] = [];
		for (const army of this._sim.armies) {
			const view = this._armyViews.get(army.id);
			if (view) posts.push({ id: army.id, realm: army.realm, x: view.mesh.position.x, y: view.mesh.position.y, z: view.mesh.position.z, yaw: view.mesh.rotation.y, scale: view.mesh.scaling.x, marching: view.marching, afloat: view.afloat, shown: view.mesh.isVisible });
		}
		this._campaign?.update(dt, this._sim, posts, this._height, this._speed > 0 && !uiState.blocked, { hours: this._sim.hour + this._hourPart, dark: air.dark, winter: air.season.w, snowAt: (x, z) => air.snowAt(x, z) });
		this._realmBand?.see(this._height);
		this._scenery?.update(this._camera!.position, air.season.w, dt, air.time);
	}

	private _pool(template: string, points: { x: number; z: number; scale: number }[]): void {
		const pool = (this._pools[template] ??= []);
		const source = this._scene.getMeshByName(template) as Mesh | null;
		if (!source) return;
		while (pool.length < points.length) {
			const mesh = source.createInstance(`${template}_${pool.length}`);
			mesh.parent = null;
			mesh.isPickable = false;
			pool.push(mesh);
		}
		pool.forEach((mesh, i) => {
			const p = points[i];
			mesh.setEnabled(!!p);
			if (p) {
				mesh.position.set(p.x, MARKER_Y + highestLand(p.x, p.z, 55 * p.scale), p.z);
				mesh.scaling.setAll(p.scale);
			}
		});
	}

	private _syncMarkers(): void {
		const sim = this._sim;
		const scale = Math.max(1, Math.min(4.2, this._height / 2600)) * trueSize(this._height);
		const at = (id: number, s = scale) => ({ x: this._worldX(sim.provinces[id].data.lx), z: this._worldZ(sim.provinces[id].data.ly), scale: s });
		const army = sim.armies.find((a) => a.id === this._selectedArmy);
		const view = army ? this._armyViews.get(army.id) : undefined;
		this._pool("SelectionRing", view ? [{ x: view.mesh.position.x, z: view.mesh.position.z, scale }] : []);
		this._pool("PathMarker", army && army.realm === sim.player ? army.path.map((id) => at(id)) : []);
		// close up the smoke and the trenches tell it better
		const far = this._height > 5200;
		this._pool("BattleMarker", far ? sim.battles.map((id) => at(id)) : []);
		this._pool("SiegeMarker", far ? sim.provinces.filter((p) => p.siege).map((p) => at(p.id)) : []);
	}

	private _syncLabels(): void {
		// the lower the view, the further it reaches
		const reach = this._height * (0.7 + 1.1 * Math.max(0.55, this._setback(this._height) / this._height));
		const shown: { label: CityTag | NameLabel; rank: number }[] = [];
		for (const p of this._sim.provinces) {
			const tag = this._cityTags[p.id];
			const label = (tag ?? this._provinceLabels[p.id])!;
			// great towns first, the small ones on the way down
			const nearer = p.id === this._selectedProvince ? this._height < 9000 : this._height < (!tag ? 2700 : tag.capital ? 9000 : p.dev >= 6 ? 5600 : 3900);
			const show = this._started && nearer && Math.abs(this._worldX(p.data.x) - this._focusX) < reach && Math.abs(this._worldZ(p.data.y) - this._focusZ) < reach;
			if (show) shown.push({ label, rank: p.id === this._selectedProvince ? 1000 : tag?.capital ? 500 : tag ? 100 + p.dev : p.dev });
			else if (label.box.isVisible) label.box.isVisible = false;
		}
		if (this._started) this._labels!.arrange(shown.sort((a, b) => b.rank - a.rank).map((s) => s.label), [...this._armyViews.values()].map((v) => v.counter), uiState.covers);
		this._realmNames?.show(this._height, this._started ? -1 : this._preview);
		for (const { counter } of this._armyViews.values()) if (counter.box.isVisible !== this._started) counter.box.isVisible = this._started;
	}

	// ---------- interface ----------
	private _refreshUI(): void {
		if (this._started) {
			if (this._selectedArmy >= 0 && !this._sim.armies.some((a) => a.id === this._selectedArmy)) this._selectedArmy = -1;
			if (this._mapMode !== "political") this._paintProvinces();
			this._handleAlerts();
			this._handleOffers();
			this._checkEnd();
		}
		uiState.notify();
	}

	private _side(first: number, others: Iterable<number>): { realms: number[]; men: number } {
		const realms = [first, ...[...others].filter((r) => r !== first)];
		return { realms, men: this._sim.sideMen(realms) };
	}

	private _handleAlerts(): void {
		const sim = this._sim;
		if (uiState.blocked) return;
		while (sim.alerts.length) {
			const id = sim.alerts.shift();
			const war = sim.wars.find((w) => w.id === id);
			if (!war || !war.defenders.has(sim.player)) continue;
			this._setSpeed(0);
			const hint = () => uiState.showToast(UNPAUSE_HINT, "info", 5000);
			uiState.showDialog({
				title: "War is declared",
				body: war.leaderD === sim.player ? `${sim.realmName(war.leaderA)} has declared war on you.` : `${sim.realmName(war.leaderA)} attacked your ally ${sim.realmName(war.leaderD)}. You honour the alliance and join the war.`,
				realm: war.leaderA,
				sides: [
					{ title: "Your side", ...this._side(sim.player, war.defenders) },
					{ title: "Enemies", ...this._side(war.leaderA, war.attackers) },
				],
				buttons: [{ label: "To arms!", tone: "primary", onClick: hint }],
				onCancel: hint,
			});
			return;
		}
	}

	private _handleOffers(): void {
		const sim = this._sim;
		if (uiState.blocked) return;
		while (sim.offers.length) {
			const offer = sim.offers.shift()!;
			const war = sim.wars.find((w) => w.id === offer.war);
			if (!war || (this._offerCooldown.get(war.id) ?? -1) > sim.hour) continue;
			const theirs = war.attackers.has(offer.from) ? "attackers" : "defenders";
			const mine = theirs === "attackers" ? "defenders" : "attackers";
			const count = (side: "attackers" | "defenders") => {
				const n = sim.spoils(war, side).length;
				return `${n} province${n === 1 ? "" : "s"}`;
			};
			uiState.showDialog({
				title: `${sim.realmName(offer.from)} offers peace`,
				body: {
					white: "They propose a white peace. Every occupied province returns to its owner.",
					demands: `They demand to keep every province their side occupies: ${count(theirs)}.`,
					surrender: `They surrender. Your side keeps every province it occupies: ${count(mine)}.`,
				}[offer.kind],
				realm: offer.from,
				buttons: [
					{
						label: "Accept peace",
						tone: "primary",
						onClick: () => {
							if (sim.wars.includes(war)) sim.makePeace(war, offer.kind, offer.kind === "white" ? null : offer.kind === "demands" ? theirs : mine);
							this._refreshUI();
						},
					},
					{ label: "Refuse and fight on", onClick: () => this._offerCooldown.set(war.id, sim.hour + 6 * 24) },
				],
			});
			return;
		}
	}

	// ---------- orders from the interface ----------
	private _command(army: Army, order: () => void): void {
		if (!this._sim.armies.includes(army) || army.realm !== this._sim.player || army.inBattle || army.retreating) return;
		order();
		this._refreshUI();
	}

	private _build(province: number, kind: BuildKind): void {
		if (!this._sim.build(this._sim.player, province, kind)) uiState.showToast(`${this._sim.canBuild(this._sim.player, province, kind)}.`, "bad");
		this._refreshUI();
	}

	private _confirmDisband(army: Army): void {
		uiState.showDialog({
			title: "Disband this army?",
			body: `${Math.round(army.men).toLocaleString()} soldiers go home for good. Half of them return to your manpower.`,
			realm: this._sim.player,
			buttons: [{ label: "Disband", tone: "danger", onClick: () => this._command(army, () => this._sim.disband(army)) }, { label: "Keep the army" }],
			onCancel: () => {},
		});
	}

	private _gift(realm: number): void {
		const sim = this._sim;
		const me = sim.realms[sim.player];
		if (me.gold < COSTS.improveGold || (me.improveCooldown[realm] ?? -1) > sim.hour) return;
		me.gold -= COSTS.improveGold;
		me.improveCooldown[realm] = sim.hour + 24;
		sim.addRelation(sim.player, realm, 12);
		this._refreshUI();
	}

	private _confirmBreak(realm: number): void {
		const sim = this._sim;
		uiState.showDialog({
			title: `End the alliance with ${sim.realmName(realm)}?`,
			body: "They will no longer defend you, and relations fall by 25.",
			realm,
			buttons: [
				{
					label: "End the alliance",
					tone: "danger",
					onClick: () => {
						if (!sim.allied(sim.player, realm)) return;
						sim.pacts.delete(pairKey(sim.player, realm));
						sim.addRelation(sim.player, realm, -25);
						sim.addLog(`${sim.realmName(sim.player)} ended the alliance with ${sim.realmName(realm)}.`, "bad");
						this._refreshUI();
					},
				},
				{ label: "Stay allied" },
			],
			onCancel: () => {},
		});
	}

	private _confirmWar(target: number): void {
		const sim = this._sim;
		const me = sim.player;
		const theirs = sim.realms.filter((r) => r.alive && r.id !== me && sim.allied(target, r.id) && !sim.allied(me, r.id));
		// the same rule declareWar applies to an attacker's allies
		const ours = sim.realms.filter((r) => r.alive && r.id !== target && sim.allied(me, r.id) && !sim.allied(target, r.id) && sim.relation(r.id, me) > 30);
		const allies = theirs.map((r) => r.name).join(", ");
		const pact = sim.pact(me, target) === "nonaggression" ? " This breaks your non-aggression pact and angers every other realm." : "";
		uiState.showDialog({
			title: `Declare war on ${sim.realmName(target)}?`,
			body: `${allies ? `Their allies will join them: ${allies}.` : "They have no allies who would join."}${pact}`,
			realm: target,
			sides: [
				{ title: "Your side", ...this._side(me, ours.map((r) => r.id)) },
				{ title: "Their side", ...this._side(target, theirs.map((r) => r.id)) },
			],
			buttons: [{ label: "Declare war", tone: "danger", onClick: () => { sim.declareWar(me, target); this._refreshUI(); } }, { label: "Cancel" }],
			onCancel: () => {},
		});
	}

	private _propose(target: number, kind: PactKind): void {
		const sim = this._sim;
		const accept = { alliance: RealmAI.acceptsAlliance, trade: RealmAI.acceptsTrade, nonaggression: RealmAI.acceptsNonAggression }[kind];
		if (!accept(sim, target, sim.player)) return;
		sim.pacts.set(pairKey(sim.player, target), kind);
		sim.addLog(`${sim.realmName(target)} accepted your ${{ nonaggression: "non-aggression pact", trade: "trade pact", alliance: "alliance" }[kind]}.`, "good");
		this._refreshUI();
	}

	private _confirmPeace(war: War, kind: PeaceOffer["kind"]): void {
		const sim = this._sim;
		if (!sim.wars.includes(war) || !sim.peaceAcceptance(war, sim.player, kind)) return;
		const mine = war.attackers.has(sim.player) ? "attackers" : "defenders";
		const theirs = mine === "attackers" ? "defenders" : "attackers";
		const list = (side: "attackers" | "defenders") => {
			const names = sim.spoils(war, side).map((p) => p.data.name);
			return names.length ? `${names.length} province${names.length === 1 ? "" : "s"}: ${names.slice(0, 6).join(", ")}${names.length > 6 ? " and more" : ""}` : "no provinces, because none are occupied";
		};
		const text = {
			white: { title: "Offer a white peace?", body: "The war ends. Every occupied province returns to its owner.", label: "End the war" },
			demands: { title: "Demand the occupied land?", body: `The war ends and your side keeps ${list(mine)}.`, label: "Demand it" },
			surrender: { title: "Concede this war?", body: `The war ends and the enemy keeps ${list(theirs)}.`, label: "Concede" },
		}[kind];
		uiState.showDialog({
			title: text.title,
			body: text.body,
			realm: mine === "attackers" ? war.leaderD : war.leaderA,
			buttons: [
				{
					label: text.label,
					tone: kind === "surrender" ? "danger" : "primary",
					onClick: () => {
						if (sim.wars.includes(war)) sim.makePeace(war, kind, kind === "white" ? null : kind === "demands" ? mine : theirs);
						this._refreshUI();
					},
				},
				{ label: "Fight on" },
			],
			onCancel: () => {},
		});
	}
}
