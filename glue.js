/**
 * Everything a WebAssembly module cannot do on its own: this file hands the browser's functions to the game and the browser's
 * events back to it. It decides nothing about the game, that is all in game/*.blood. The services at the top of
 * game/scene/gl.blood, game/view/pen.blood, game/play/page.blood, game/ui/dom.blood and game/ui/sound.blood describe each call.
 */
"use strict";

// ---- memory ---------------------------------------------------------------------------------------------------------

let game = null; // the exports of the module
let app = 0n; // the number of the running game
let U8, U32, F32, F64;
const decoder = new TextDecoder(), encoder = new TextEncoder();

/** The views go stale whenever the memory grows. */
function look() {
	if (U8?.buffer === game.memory.buffer) return;
	const { buffer } = game.memory;
	U8 = new Uint8Array(buffer);
	U32 = new Uint32Array(buffer);
	F32 = new Float32Array(buffer);
	F64 = new Float64Array(buffer);
}

function text(at, long) {
	look();
	return decoder.decode(U8.subarray(at >>> 0, (at >>> 0) + long));
}

function setFloat(at, value) {
	look();
	F64[at >>> 3] = value;
}

/** Calls `use` with pointer and length of every one of `parts`, bytes or texts, copied into the game's memory. */
function lend(parts, use) {
	const held = [];
	try {
		const args = [];
		for (const part of parts) {
			const bytes = typeof part === "string" ? encoder.encode(part) : part;
			if (!bytes.length) { args.push(0, 0); continue; }
			const at = game.blood_alloc(bytes.length, 16) >>> 0;
			if (!at) throw new Error("The game is out of memory");
			held.push([at, bytes.length]);
			look();
			U8.set(bytes, at);
			args.push(at, bytes.length);
		}
		return use(...args);
	} finally {
		for (const [at, long] of held) game.blood_free(at, long);
	}
}

// ---- calls into the game --------------------------------------------------------------------------------------------

let inside = false, broken = false;
const later = [];

/** The game is one piece and cannot be entered twice: what happens while it runs, such as a lost focus, waits its turn. */
function enter(call) {
	if (broken || !app) return 0;
	if (inside) { later.push(call); return 0; }
	inside = true;
	try {
		return call();
	} catch (error) {
		console.error("The game stopped:", error);
		broken = true;
		if (ready) restart(); else fail();
		return 0;
	} finally {
		inside = false;
		if (later.length && !broken) enter(later.shift());
	}
}

const feed = (name, bytes) => enter(() => lend([name, bytes], (n, nl, b, bl) => game.sultan_feed(app, n, nl, b, bl)));

// ---- the loading screen ---------------------------------------------------------------------------------------------

const loading = document.querySelector(".sc-loading");
let ready = false;

function fail() {
	ready = false;
	loading.innerHTML = '<h1>Sultan Chronicles</h1><p data-tone="bad">The map could not be loaded. Reload the page to try again.</p>';
	if (!loading.isConnected) document.querySelector("main").append(loading);
}

/** The browser can take the graphics card away, for example after a long sleep: the game goes on from its save. */
function restart() {
	let last = 0;
	try { last = Number(sessionStorage.getItem("sultan-restart") ?? 0); } catch { /* no storage */ }
	if (Date.now() - last < 60000) return fail();
	try { sessionStorage.setItem("sultan-restart", String(Date.now())); } catch { return fail(); }
	location.reload();
}

const shell = {
	sc_loading(percent, state) {
		if (state === 2) return fail();
		if (state === 1) { ready = true; loading.remove(); return; }
		const bar = loading.querySelector(".sc-loading-bar");
		if (!bar) return;
		bar.setAttribute("aria-valuenow", percent);
		bar.firstElementChild.style.width = `${percent}%`;
	},
};

// ---- the graphics card ----------------------------------------------------------------------------------------------

const map = document.getElementById("map");
const gl = map.getContext("webgl2", { depth: false, stencil: false, antialias: false, powerPreference: "high-performance", failIfMajorPerformanceCaveat: false });

/** Things named by a number; the numbers of dropped ones are used again. */
class Shelf {
	things = [null];
	free = [];
	add(thing) {
		const id = this.free.pop() ?? this.things.length;
		this.things[id] = thing;
		return id;
	}
	get(id) { return this.things[id] ?? null; }
	drop(id) {
		const thing = this.things[id];
		if (!id || !thing) return null;
		this.things[id] = null;
		this.free.push(id);
		return thing;
	}
}

const programs = new Shelf(), uniforms = new Shelf(), buffers = new Shelf(), layouts = new Shelf(), textures = new Shelf(), targets = new Shelf();
const extension = (...names) => gl && names.map((name) => gl.getExtension(name)).find(Boolean);
const parallel = extension("KHR_parallel_shader_compile");
const slanted = extension("EXT_texture_filter_anisotropic");
const halfFloats = extension("EXT_color_buffer_float", "EXT_color_buffer_half_float");
const clamps = extension("EXT_depth_clamp");
const timer = extension("EXT_disjoint_timer_query_webgl2");
extension("OES_texture_float_linear");
const finest = slanted ? gl.getParameter(slanted.MAX_TEXTURE_MAX_ANISOTROPY_EXT) : 1;
const packed = {
	astc: !!extension("WEBGL_compressed_texture_astc"),
	bptc: !!extension("EXT_texture_compression_bptc"),
	s3tc: !!extension("WEBGL_compressed_texture_s3tc"),
	pvrtc: !!extension("WEBGL_compressed_texture_pvrtc"),
	etc2: !!extension("WEBGL_compressed_texture_etc"),
	etc1: !!extension("WEBGL_compressed_texture_etc1"),
};

// how the numbers of gl.blood are called by WebGL
const FORMS = gl && [
	[gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE],
	[gl.RGBA16F, gl.RGBA, gl.FLOAT],
	[gl.RGBA32F, gl.RGBA, gl.FLOAT],
	[gl.R32F, gl.RED, gl.FLOAT],
	[gl.RG16F, gl.RG, gl.FLOAT],
	[gl.DEPTH_COMPONENT16, gl.DEPTH_COMPONENT, gl.UNSIGNED_SHORT],
	[gl.DEPTH_COMPONENT32F, gl.DEPTH_COMPONENT, gl.FLOAT],
	[gl.DEPTH24_STENCIL8, gl.DEPTH_STENCIL, gl.UNSIGNED_INT_24_8],
	[gl.R8, gl.RED, gl.UNSIGNED_BYTE],
	[gl.R16F, gl.RED, gl.FLOAT],
];
const SHADOW = 5, DEPTH = 6, DEPTH_STENCIL = 7, DEEP = 2;
const KINDS = gl && [gl.ARRAY_BUFFER, gl.ELEMENT_ARRAY_BUFFER, gl.UNIFORM_BUFFER];
const BLENDS = gl && [
	null,
	[gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE],
	[gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE],
	[gl.ONE, gl.ONE, gl.ZERO, gl.ONE],
	[gl.DST_COLOR, gl.ZERO, gl.ONE, gl.ONE],
];

let program = null, layout = null, target = null, spare = 0;
// what the card was last told, so that it is not told again: the picture in each unit, the block in each slot, and the state
const shown = [], blocks = [];
let mixing = -1, testing = -1, writing = -1, coloring = -1, culling = -1, factorNow = 0, unitsNow = 0;
if (gl) {
	spare = Math.min(gl.getParameter(gl.MAX_COMBINED_TEXTURE_IMAGE_UNITS), 32) - 1; // no shader reads this unit: pictures are filled there
	gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
	gl.frontFace(gl.CCW);
}

/** Makes a texture the one that is written to. */
function hold(t) {
	gl.activeTexture(gl.TEXTURE0 + spare);
	gl.bindTexture(t.target, t.name);
}

/** Sets how the held texture is read. */
function readAs(t) {
	const depth = t.form >= SHADOW && t.form <= DEPTH_STENCIL;
	const filter = t.form === SHADOW ? 1 : depth ? 0 : t.filter;
	const far = depth || !t.repeats ? gl.CLAMP_TO_EDGE : gl.REPEAT;
	gl.texParameteri(t.target, gl.TEXTURE_MAG_FILTER, filter ? gl.LINEAR : gl.NEAREST);
	gl.texParameteri(t.target, gl.TEXTURE_MIN_FILTER, filter === DEEP ? gl.LINEAR_MIPMAP_LINEAR : filter ? gl.LINEAR : gl.NEAREST);
	gl.texParameteri(t.target, gl.TEXTURE_WRAP_S, far);
	gl.texParameteri(t.target, gl.TEXTURE_WRAP_T, far);
	if (t.form === SHADOW) {
		gl.texParameteri(t.target, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
		gl.texParameteri(t.target, gl.TEXTURE_COMPARE_FUNC, gl.LESS);
	}
	if (slanted && !depth) gl.texParameterf(t.target, slanted.TEXTURE_MAX_ANISOTROPY_EXT, filter === DEEP ? Math.min(t.slant, finest) : 1);
}

/** Puts a picture or a canvas into a plain texture, with its smaller copies. */
function pour(t, source, flip) {
	hold(t);
	gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, !!flip);
	gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, source);
	gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
	if (t.filter === DEEP) gl.generateMipmap(gl.TEXTURE_2D);
}

/** Puts an unpacked KTX2 file into a texture: every layer of every smaller copy. */
function pourPacked(t, { width, height, layerCount, mipmaps, transcodedFormat: format, errors }) {
	if (errors) throw new Error(errors);
	const plain = format === gl.RGBA8, levels = mipmaps.length / layerCount;
	hold(t);
	if (t.layers) gl.texStorage3D(t.target, levels, format, width, height, layerCount);
	mipmaps.forEach(({ data, width: w, height: h, layerIndex }, i) => {
		const level = Math.floor(i / layerCount);
		if (t.layers) {
			if (plain) gl.texSubImage3D(t.target, level, 0, 0, layerIndex, w, h, 1, gl.RGBA, gl.UNSIGNED_BYTE, data);
			else gl.compressedTexSubImage3D(t.target, level, 0, 0, layerIndex, w, h, 1, format, data);
		} else if (plain) gl.texImage2D(t.target, level, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
		else gl.compressedTexImage2D(t.target, level, format, w, h, 0, data);
	});
	gl.texParameteri(t.target, gl.TEXTURE_MAX_LEVEL, levels - 1);
}

// The Khronos decoder in public/ktx works beside the page, in up to four workers.
const helpers = new Set(), waiting = [];
const most = Math.max(1, Math.min(Math.floor((navigator.hardwareConcurrency || 2) * 0.5), 4));
let packs = 0; // pictures that have been asked for and are not unpacked yet
function hire() {
	const worker = new Worker("unpack.js");
	const helper = { worker, job: null };
	const end = (use) => {
		const { job } = helper;
		helper.job = null;
		if (job) { packs--; use(job); }
		handOut();
	};
	worker.onmessage = ({ data }) => end((job) => data.picture ? job.done(data.picture) : job.failed(new Error(data.problem)));
	worker.onerror = (event) => end((job) => job.failed(new Error(event.message)));
	helpers.add(helper);
}
/** The workers and what they load one after another are on their way before the first picture is there. */
function hireEarly() {
	const own = packed.astc ? "uastc_astc.wasm" : packed.bptc ? "uastc_bc7.wasm" : "uastc_rgba8_srgb_v2.wasm";
	for (const part of ["msc_basis_transcoder.wasm", "msc_basis_transcoder.js", "zstddec.wasm", own]) fetched(`/ktx/${part}`).then(release, () => {});
	while (helpers.size < most) hire();
}
function unpack(bytes) {
	return new Promise((done, failed) => {
		waiting.push({ bytes, done, failed });
		if (helpers.size < most && ![...helpers].some((h) => !h.job)) hire();
		handOut();
	});
}
function handOut() {
	for (const helper of helpers) {
		if (helper.job || !waiting.length) continue;
		helper.job = waiting.shift();
		helper.worker.postMessage({ bytes: helper.job.bytes, caps: packed }, [helper.job.bytes.buffer]);
	}
	// more decoders than pictures still to come: their memory goes back at once
	for (const helper of helpers) {
		if (helper.job || helpers.size <= packs) continue;
		helper.worker.terminate();
		helpers.delete(helper);
	}
}

/** Gives the memory of bytes that nobody reads any more back at once, instead of whenever the browser next tidies up. */
const release = (bytes) => { bytes?.buffer.transfer?.(0); };

async function fetched(url) {
	const response = await fetch(address(url));
	if (!response.ok) throw new Error(`${url}: ${response.status}`);
	return new Uint8Array(await response.arrayBuffer());
}

const published = new Map();
// the game may lie in a folder of its site, as on GitHub Pages: "/map/…" is looked for beside the page
const address = (url) => url.startsWith("pen:") ? published.get(url.slice(4)) ?? "" : url.replace(/^\/(?!\/)/, "");

async function bring(t, url, flip) {
	if (url.endsWith(".ktx2")) {
		packs++;
		const bytes = await fetched(url).catch((error) => { packs--; handOut(); throw error; });
		const picture = await unpack(bytes);
		if (t.name) pourPacked(t, picture);
		for (const { data } of picture.mipmaps) release(data);
	} else {
		const image = new Image();
		image.src = address(url);
		await image.decode();
		if (t.name) pour(t, image, flip);
		image.src = ""; // and its pixels with it
	}
	t.state = 1;
}

/** Fills a buffer from the game's memory. The triangles belong to a layout, so none may be in use meanwhile. */
function fill(id, kind, heap, at, count, often) {
	look();
	const place = KINDS[kind];
	if (kind === 1) gl.bindVertexArray(null);
	gl.bindBuffer(place, buffers.get(id));
	const use = often ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW;
	if (count) gl.bufferData(place, heap(), use, at >>> 2, count); else gl.bufferData(place, 0, use);
	if (kind === 1) gl.bindVertexArray(layout);
}

function fillTexture(id, layer, wide, high, heap, at, count) {
	const t = textures.get(id);
	if (!t || !count) return;
	look();
	const [inner, format, type] = FORMS[t.form];
	hold(t);
	if (t.layers) gl.texSubImage3D(t.target, 0, 0, 0, layer, wide, high, 1, format, type, heap(), at);
	else if (t.wide === wide && t.high === high) gl.texSubImage2D(t.target, 0, 0, 0, wide, high, format, type, heap(), at);
	else gl.texImage2D(t.target, 0, inner, wide, high, 0, format, type, heap(), at);
	if (!t.layers) Object.assign(t, { wide, high });
}

const attach = () => gl.bindFramebuffer(gl.FRAMEBUFFER, target ? target.drawn : null);

// the time the card takes, as far as the browser tells it
const queries = [];
let measuring = null, busy = 0;
function startMeasuring() {
	if (!timer) return;
	while (queries.length && gl.getQueryParameter(queries[0], gl.QUERY_RESULT_AVAILABLE)) {
		const query = queries.shift();
		if (!gl.getParameter(timer.GPU_DISJOINT_EXT)) busy = gl.getQueryParameter(query, gl.QUERY_RESULT) / 1e6;
		gl.deleteQuery(query);
	}
	if (queries.length > 4) return;
	measuring = gl.createQuery();
	gl.beginQuery(timer.TIME_ELAPSED_EXT, measuring);
}
function stopMeasuring() {
	if (!measuring) return;
	gl.endQuery(timer.TIME_ELAPSED_EXT);
	queries.push(measuring);
	measuring = null;
}

const narrow = new Uint16Array(16384); // on the way from the game's numbers to the card's shorter ones
const graphics = {
	sc_program(v, vl, f, fl, a, al) {
		const made = gl.createProgram();
		const shaders = [[gl.VERTEX_SHADER, text(v, vl)], [gl.FRAGMENT_SHADER, text(f, fl)]].map(([kind, source]) => {
			const shader = gl.createShader(kind);
			gl.shaderSource(shader, source);
			gl.compileShader(shader);
			gl.attachShader(made, shader);
			return shader;
		});
		text(a, al).split(",").forEach((name, place) => gl.bindAttribLocation(made, place, name));
		gl.linkProgram(made);
		return programs.add({ name: made, shaders, state: 0, uniforms: new Map(), members: new Map() });
	},
	sc_program_state(id) {
		const p = programs.get(id);
		if (!p) return 2;
		if (p.state) return p.state;
		if (parallel && !gl.getProgramParameter(p.name, parallel.COMPLETION_STATUS_KHR)) return 0;
		if (!gl.getProgramParameter(p.name, gl.LINK_STATUS)) {
			if (!gl.isContextLost()) console.error("A shader does not work:", gl.getProgramInfoLog(p.name), ...p.shaders.map((s) => gl.getShaderInfoLog(s)));
			return p.state = 2;
		}
		const count = gl.getProgramParameter(p.name, gl.ACTIVE_UNIFORMS);
		const all = [...Array(count).keys()];
		const blocks = count ? gl.getActiveUniforms(p.name, all, gl.UNIFORM_BLOCK_INDEX) : [];
		const offsets = count ? gl.getActiveUniforms(p.name, all, gl.UNIFORM_OFFSET) : [];
		for (const i of all) {
			const { name, type, size } = gl.getActiveUniform(p.name, i);
			const plain = name.replace(/\[0\]$/, "");
			if (blocks[i] >= 0) p.members.set(plain, offsets[i]).set(name, offsets[i]);
			else p.uniforms.set(plain, { program: p, place: gl.getUniformLocation(p.name, name), type, size });
		}
		// a program keeps the text of its shaders as long as they hang on it
		for (const shader of p.shaders.splice(0)) { gl.detachShader(p.name, shader); gl.deleteShader(shader); }
		return p.state = 1;
	},
	sc_use_program(id) {
		if (program && program === programs.get(id)) return;
		program = programs.get(id);
		gl.useProgram(program?.name ?? null);
	},
	sc_uniform(id, n, nl) {
		const u = programs.get(id)?.uniforms.get(text(n, nl));
		return u ? u.id ??= uniforms.add(u) : 0;
	},
	sc_set_uniform(id, at, count) {
		const u = uniforms.get(id);
		if (!u || !count) return;
		look();
		if (u.program !== program) gl.useProgram(u.program.name);
		const from = at >>> 2;
		const some = (each) => Math.min(count, each * u.size);
		switch (u.type) {
			case gl.FLOAT: gl.uniform1fv(u.place, F32, from, some(1)); break;
			case gl.FLOAT_VEC2: gl.uniform2fv(u.place, F32, from, some(2)); break;
			case gl.FLOAT_VEC3: gl.uniform3fv(u.place, F32, from, some(3)); break;
			case gl.FLOAT_VEC4: gl.uniform4fv(u.place, F32, from, some(4)); break;
			case gl.FLOAT_MAT2: gl.uniformMatrix2fv(u.place, false, F32, from, some(4)); break;
			case gl.FLOAT_MAT3: gl.uniformMatrix3fv(u.place, false, F32, from, some(9)); break;
			case gl.FLOAT_MAT4: gl.uniformMatrix4fv(u.place, false, F32, from, some(16)); break;
			case gl.INT_VEC2: case gl.BOOL_VEC2: gl.uniform2iv(u.place, Int32Array.from(F32.subarray(from, from + some(2)))); break;
			case gl.UNSIGNED_INT: gl.uniform1uiv(u.place, Uint32Array.from(F32.subarray(from, from + some(1)))); break;
			default: gl.uniform1iv(u.place, Int32Array.from(F32.subarray(from, from + some(1))));
		}
		if (u.program !== program) gl.useProgram(program?.name ?? null);
	},
	sc_set_sampler(id, unit) {
		const u = uniforms.get(id);
		if (!u) return;
		if (u.program !== program) gl.useProgram(u.program.name);
		gl.uniform1i(u.place, unit);
		if (u.program !== program) gl.useProgram(program?.name ?? null);
	},
	sc_block(id, n, nl, slot) {
		const p = programs.get(id);
		const at = gl.getUniformBlockIndex(p.name, text(n, nl));
		if (at === gl.INVALID_INDEX) return 0;
		gl.uniformBlockBinding(p.name, at, slot);
		return gl.getActiveUniformBlockParameter(p.name, at, gl.UNIFORM_BLOCK_DATA_SIZE);
	},
	sc_member: (id, n, nl) => programs.get(id)?.members.get(text(n, nl)) ?? -1,

	sc_buffer: () => buffers.add(gl.createBuffer()),
	sc_drop_buffer(id) { gl.deleteBuffer(buffers.drop(id)); },
	sc_fill_floats: (id, kind, at, count, often) => fill(id, kind, () => F32, at, count, often),
	sc_fill_words: (id, kind, at, count, often) => fill(id, kind, () => U32, at, count, often),
	sc_fill_narrow(id, at, count, often) {
		look();
		gl.bindVertexArray(null);
		gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffers.get(id));
		gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, count * 2, often ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
		for (let done = 0; done < count; done += narrow.length) {
			const some = Math.min(narrow.length, count - done), from = (at >>> 2) + done;
			narrow.set(U32.subarray(from, from + some));
			gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER, done * 2, narrow, 0, some);
		}
		gl.bindVertexArray(layout);
	},
	sc_patch_floats(id, kind, to, at, count) {
		if (!count) return;
		look();
		if (kind === 1) gl.bindVertexArray(null);
		gl.bindBuffer(KINDS[kind], buffers.get(id));
		gl.bufferSubData(KINDS[kind], to >>> 0, F32, at >>> 2, count);
		if (kind === 1) gl.bindVertexArray(layout);
	},
	sc_bind_block(slot, id) {
		const buffer = buffers.get(id);
		if (blocks[slot] !== buffer) gl.bindBufferBase(gl.UNIFORM_BUFFER, slot, blocks[slot] = buffer);
	},

	sc_layout: () => layouts.add(gl.createVertexArray()),
	sc_drop_layout(id) {
		const l = layouts.drop(id);
		if (l === layout) gl.bindVertexArray(layout = null);
		gl.deleteVertexArray(l);
	},
	sc_use_layout(id) {
		const l = layouts.get(id);
		if (l !== layout) gl.bindVertexArray(layout = l);
	},
	sc_attribute(place, id, size, stride, offset, every) {
		if (!id) return gl.disableVertexAttribArray(place);
		gl.bindBuffer(gl.ARRAY_BUFFER, buffers.get(id));
		gl.enableVertexAttribArray(place);
		gl.vertexAttribPointer(place, size, gl.FLOAT, false, stride, offset);
		gl.vertexAttribDivisor(place, every);
	},
	sc_triangles_of(id) { gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffers.get(id)); },
	sc_draw(first, count, copies, narrow) {
		const type = narrow ? gl.UNSIGNED_SHORT : gl.UNSIGNED_INT, from = first * (narrow ? 2 : 4);
		if (copies) gl.drawElementsInstanced(gl.TRIANGLES, count, type, from, copies);
		else gl.drawElements(gl.TRIANGLES, count, type, from);
	},

	sc_texture(wide, high, layers, form) {
		const t = { name: gl.createTexture(), target: layers ? gl.TEXTURE_2D_ARRAY : gl.TEXTURE_2D, form, wide, high, layers, filter: DEEP, repeats: 1, slant: 4, state: 1 };
		const [inner, format, type] = FORMS[form];
		hold(t);
		if (layers) gl.texImage3D(t.target, 0, inner, wide, high, layers, 0, format, type, null);
		else gl.texImage2D(t.target, 0, inner, wide, high, 0, format, type, null);
		readAs(t);
		return textures.add(t);
	},
	sc_drop_texture(id) {
		const t = textures.drop(id);
		if (!t) return;
		gl.deleteTexture(t.name);
		t.name = null;
	},
	sc_fill_texture: (id, layer, wide, high, at, count) => fillTexture(id, layer, wide, high, () => U8, at >>> 0, count),
	sc_fill_texture_floats: (id, layer, wide, high, at, count) => fillTexture(id, layer, wide, high, () => F32, at >>> 2, count),
	sc_picture(id, u, ul, flip) {
		const t = textures.get(id), url = text(u, ul);
		t.state = 0;
		bring(t, url, flip).catch((error) => {
			t.state = 2;
			console.warn("A picture is missing:", url.slice(0, 80), error);
		});
	},
	sc_picture_state: (id) => textures.get(id)?.state ?? 2,
	sc_sampling(id, filter, repeats, slant) {
		const t = textures.get(id);
		if (!t) return;
		Object.assign(t, { filter, repeats, slant });
		hold(t);
		readAs(t);
	},
	sc_shrink(id) {
		const t = textures.get(id);
		hold(t);
		gl.generateMipmap(t.target);
	},
	sc_use_texture(unit, id) {
		const t = textures.get(id), name = t?.name ?? null;
		if (shown[unit] === name) return;
		shown[unit] = name;
		gl.activeTexture(gl.TEXTURE0 + unit);
		gl.bindTexture(t?.target ?? gl.TEXTURE_2D, name);
	},

	sc_target(color, depth, layer, samples, wide, high) {
		const c = textures.get(color), d = textures.get(depth);
		const edge = d?.form === DEPTH_STENCIL ? gl.DEPTH_STENCIL_ATTACHMENT : gl.DEPTH_ATTACHMENT;
		const t = { made: gl.createFramebuffer(), drawn: null, sheets: [], wide, high, color: !!c, depth: d?.form === DEPTH };
		gl.bindFramebuffer(gl.FRAMEBUFFER, t.made);
		for (const [thing, at] of [[c, gl.COLOR_ATTACHMENT0], [d, edge]]) {
			if (!thing) continue;
			if (thing.layers) gl.framebufferTextureLayer(gl.FRAMEBUFFER, at, thing.name, 0, layer);
			else gl.framebufferTexture2D(gl.FRAMEBUFFER, at, gl.TEXTURE_2D, thing.name, 0);
		}
		t.drawn = t.made;
		if (samples > 1) {
			t.drawn = gl.createFramebuffer();
			gl.bindFramebuffer(gl.FRAMEBUFFER, t.drawn);
			for (const [thing, at] of [[c, gl.COLOR_ATTACHMENT0], [d, edge]]) {
				if (!thing) continue;
				const sheet = gl.createRenderbuffer();
				gl.bindRenderbuffer(gl.RENDERBUFFER, sheet);
				gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, FORMS[thing.form][0], wide, high);
				gl.framebufferRenderbuffer(gl.FRAMEBUFFER, at, gl.RENDERBUFFER, sheet);
				t.sheets.push(sheet);
			}
		}
		const state = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
		if (state !== gl.FRAMEBUFFER_COMPLETE && !gl.isContextLost()) console.error("Cannot draw into a target:", state);
		attach();
		return targets.add(t);
	},
	sc_drop_target(id) {
		const t = targets.drop(id);
		if (!t) return;
		if (t === target) { target = null; attach(); }
		gl.deleteFramebuffer(t.made);
		if (t.drawn !== t.made) gl.deleteFramebuffer(t.drawn);
		for (const sheet of t.sheets) gl.deleteRenderbuffer(sheet);
	},
	sc_use_target(id, wide, high) {
		target = targets.get(id);
		if (!target) {
			if (map.width !== wide) map.width = wide;
			if (map.height !== high) map.height = high;
		}
		attach();
		gl.viewport(0, 0, wide, high);
	},
	sc_settle(id) {
		const t = targets.get(id);
		if (!t || t.drawn === t.made) return;
		gl.bindFramebuffer(gl.READ_FRAMEBUFFER, t.drawn);
		gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, t.made);
		gl.blitFramebuffer(0, 0, t.wide, t.high, 0, 0, t.wide, t.high, (t.color ? gl.COLOR_BUFFER_BIT : 0) | (t.depth ? gl.DEPTH_BUFFER_BIT : 0), gl.NEAREST);
		attach();
	},
	sc_forget() { gl.invalidateFramebuffer(gl.FRAMEBUFFER, [target ? gl.COLOR_ATTACHMENT0 : gl.COLOR]); },
	sc_clear(what, r, g, b, a) {
		gl.clearColor(r, g, b, a);
		gl.clear((what & 1 ? gl.COLOR_BUFFER_BIT : 0) | (what & 2 ? gl.DEPTH_BUFFER_BIT : 0) | (what & 4 ? gl.STENCIL_BUFFER_BIT : 0));
	},

	sc_state(blend, depth, writesDepth, writesColor, cull) {
		if (blend !== mixing) {
			mixing = blend;
			if (blend) { gl.enable(gl.BLEND); gl.blendFuncSeparate(...BLENDS[blend]); } else gl.disable(gl.BLEND);
		}
		if (depth !== testing) {
			testing = depth;
			if (depth) { gl.enable(gl.DEPTH_TEST); gl.depthFunc(depth === 2 ? gl.ALWAYS : gl.LEQUAL); } else gl.disable(gl.DEPTH_TEST);
		}
		if (writesDepth !== writing) gl.depthMask(!!(writing = writesDepth));
		if (writesColor !== coloring) {
			const on = !!(coloring = writesColor);
			gl.colorMask(on, on, on, on);
		}
		if (cull !== culling) {
			culling = cull;
			if (cull) { gl.enable(gl.CULL_FACE); gl.cullFace(cull === 2 ? gl.FRONT : gl.BACK); } else gl.disable(gl.CULL_FACE);
		}
	},
	sc_depth_offset(factor, units) {
		if (factor === factorNow && units === unitsNow) return;
		factorNow = factor;
		unitsNow = units;
		if (factor || units) { gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(factor, units); } else gl.disable(gl.POLYGON_OFFSET_FILL);
	},
	sc_ability(which) {
		if (which === 0) return halfFloats ? 1 : 0;
		if (which === 1) return timer ? 1 : 0;
		if (which === 4) return clamps ? 1 : 0;
		if (which === 2) {
			const fine = halfFloats ? gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES) : null;
			return Math.min(gl.getParameter(gl.MAX_SAMPLES), fine?.[0] ?? 1);
		}
		return finest;
	},
	sc_clamp(on) { if (on) gl.enable(clamps.DEPTH_CLAMP_EXT); else gl.disable(clamps.DEPTH_CLAMP_EXT); },
	sc_busy: () => busy,
};

// ---- the drawing canvas ---------------------------------------------------------------------------------------------

const canvases = new Shelf(), images = new Shelf();
const pen = (id) => canvases.get(id);
let labels = 0, fontsReady = 0;

// a font is only fetched when something is written in it: the map does not wait for that
Promise.all(['400 15px "Aref Ruqaa"', '700 16px "Aref Ruqaa"', '400 14px "Fira Sans"', '500 14px "Fira Sans"', '600 14px "Fira Sans"']
	.map((font) => document.fonts.load(font, "Aa\u0101\u0130\u015f"))).catch(() => {}).finally(() => { fontsReady = 1; });

function sheet(wide, high) {
	const canvas = document.createElement("canvas");
	canvas.width = wide;
	canvas.height = high;
	return canvas;
}

const pens = {
	sc_canvas: (wide, high) => canvases.add(sheet(wide, high).getContext("2d")),
	sc_drop_canvas(id) {
		const c = canvases.drop(id);
		if (c) c.canvas.width = c.canvas.height = 0;
	},
	sc_overlay(wide, high) {
		if (!labels) {
			const canvas = sheet(wide, high);
			canvas.id = "labels";
			map.after(canvas);
			labels = canvases.add(canvas.getContext("2d"));
		}
		const c = pen(labels);
		if (c.canvas.width !== wide || c.canvas.height !== high) Object.assign(c.canvas, { width: wide, height: high });
		return labels;
	},
	sc_wipe(id) {
		const c = pen(id);
		c.resetTransform();
		c.globalAlpha = 1;
		c.clearRect(0, 0, c.canvas.width, c.canvas.height);
	},
	sc_image(s, sl) {
		const source = text(s, sl), image = { picture: new Image(), state: 0 };
		image.picture.onload = () => { image.state = 1; };
		image.picture.onerror = () => { image.state = 2; };
		image.picture.src = source.startsWith("<svg") ? `data:image/svg+xml,${encodeURIComponent(source)}` : address(source);
		return images.add(image);
	},
	sc_drop_image(id) { images.drop(id); },
	sc_image_state: (id) => images.get(id)?.state ?? 2,

	sc_pen_save(id) { pen(id).save(); },
	sc_pen_restore(id) { pen(id).restore(); },
	sc_pen_scale(id, x, y) { pen(id).scale(x, y); },
	sc_pen_move(id, x, y) { pen(id).translate(x, y); },
	sc_pen_turn(id, angle) { pen(id).rotate(angle); },
	sc_pen_alpha(id, alpha) { pen(id).globalAlpha = alpha; },
	sc_pen_font(id, f, fl) { pen(id).font = text(f, fl); },
	sc_pen_measure: (id, t, tl) => pen(id).measureText(text(t, tl)).width,
	sc_pen_line(id, ascent, height) {
		const m = pen(id).measureText("x");
		setFloat(ascent, m.fontBoundingBoxAscent);
		setFloat(height, m.fontBoundingBoxAscent + m.fontBoundingBoxDescent);
	},
	sc_pen_place_text(id, middle) { Object.assign(pen(id), middle ? { textAlign: "center", textBaseline: "middle" } : { textAlign: "left", textBaseline: "alphabetic" }); },
	sc_pen_text(id, t, tl, x, y, c, cl, o, ol, wide, round) {
		const p = pen(id), words = text(t, tl);
		if (wide > 0) {
			p.strokeStyle = text(o, ol);
			p.lineWidth = wide;
			p.lineJoin = round ? "round" : "miter";
			p.strokeText(words, x, y);
		}
		p.fillStyle = text(c, cl);
		p.fillText(words, x, y);
	},
	sc_pen_fill(id, x, y, wide, high, c, cl) {
		pen(id).fillStyle = text(c, cl);
		pen(id).fillRect(x, y, wide, high);
	},
	sc_pen_draw(id, image, x, y, wide, high) {
		const i = images.get(image);
		if (i?.state === 1) pen(id).drawImage(i.picture, x, y, wide, high);
	},
	sc_pen_draw_part(id, image, fx, fy, fw, fh, x, y, wide, high) {
		const i = images.get(image);
		if (i?.state === 1) pen(id).drawImage(i.picture, fx, fy, fw, fh, x, y, wide, high);
	},
	sc_pen_read(id, wide, high, out, long) {
		const { data } = pen(id).getImageData(0, 0, wide, high);
		look();
		U8.set(data.subarray(0, long), out >>> 0);
	},
	sc_pen_write(id, wide, high, at, long) {
		look();
		const picture = pen(id).createImageData(wide, high);
		picture.data.set(U8.subarray(at >>> 0, (at >>> 0) + long));
		pen(id).putImageData(picture, 0, 0);
	},
	sc_pen_to_texture(id, texture) { pour(textures.get(texture), pen(id).canvas, true); },
	sc_pen_publish(id, n, nl) { published.set(text(n, nl), pen(id).canvas.toDataURL("image/webp", 0.92)); },
	sc_pen_unpublish(n, nl) { published.delete(text(n, nl)); },
	sc_fonts_ready: () => fontsReady,
};

// ---- the page -------------------------------------------------------------------------------------------------------

const SAVE = "sultan-chronicles-save", STORE = "saves";
let opened = null, database = null;

function openDatabase() {
	opened ??= new Promise((resolve, reject) => {
		const request = indexedDB.open("sultan-chronicles", 1);
		request.onupgradeneeded = () => request.result.createObjectStore(STORE);
		request.onerror = () => reject(request.error);
		request.onsuccess = () => {
			database = request.result;
			database.onclose = () => { opened = database = null; };
			resolve(database);
		};
	});
	opened.catch(() => { opened = null; });
	return opened;
}
const slot = (db, mode) => db.transaction(STORE, mode).objectStore(STORE);

function keepAtOnce(saved) {
	try { localStorage.setItem(SAVE, saved); } catch { /* the last daily save has to do */ }
}

async function findGames() {
	const found = [];
	try {
		const saved = localStorage.getItem(SAVE);
		if (saved) found.push(JSON.parse(saved));
	} catch { /* damaged or out of reach */ }
	try {
		const db = await openDatabase();
		const saved = await new Promise((resolve, reject) => {
			const request = slot(db, "readonly").get(SAVE);
			request.onsuccess = () => resolve(request.result);
			request.onerror = () => reject(request.error);
		});
		if (saved) found.push(saved);
	} catch { /* no database: the old place alone has to do */ }
	found.sort((a, b) => (b.savedAt ?? 0) - (a.savedAt ?? 0));
	for (const saved of found) feed("saved", JSON.stringify(saved));
	feed("searched", "");
}

const page = {
	sc_clock: () => performance.now(),
	sc_wall: () => Date.now(),
	sc_random: () => Math.random(),
	sc_store(n, nl, t, tl) {
		try {
			if (tl) localStorage.setItem(text(n, nl), text(t, tl)); else localStorage.removeItem(text(n, nl));
		} catch { /* it holds until the page is closed */ }
	},
	sc_keep_game(t, tl, leaving) {
		const saved = text(t, tl);
		if (leaving) keepAtOnce(saved);
		try {
			const data = JSON.parse(saved);
			if (database) slot(database, "readwrite").put(data, SAVE);
			else openDatabase().then((db) => slot(db, "readwrite").put(data, SAVE)).catch(() => keepAtOnce(saved));
		} catch { keepAtOnce(saved); }
	},
	sc_clear_game() {
		try { localStorage.removeItem(SAVE); } catch { /* nothing stored, nothing to clear */ }
		openDatabase().then((db) => slot(db, "readwrite").delete(SAVE)).catch(() => {});
	},
	sc_find_game() { void findGames(); },
	sc_figure(value, out, long) {
		const bytes = encoder.encode(value.toLocaleString()).subarray(0, long);
		look();
		U8.set(bytes, out >>> 0);
		return bytes.length;
	},
	sc_warn(t, tl) { console.warn(text(t, tl)); },
};

// ---- the interface --------------------------------------------------------------------------------------------------

const elements = new Map([[1, document.getElementById("interface")]]);
const numbers = new WeakMap(); // how each element is known to the game, and what it wants to hear
const SVG = "http://www.w3.org/2000/svg";
let focused = null;

function known(id, element) {
	elements.set(id, element);
	numbers.set(element, { id, kinds: 0 });
}

function made(markup) {
	const box = document.createElement("template");
	box.innerHTML = markup.replace(/"pen:([^"]*)"/g, (_, name) => `"${published.get(name) ?? ""}"`);
	return box.content.firstElementChild;
}

function put(element, parent, before) { elements.get(parent)?.insertBefore(element, before ? elements.get(before) ?? null : null); }

const KINDS_OF = { click: 1, dblclick: 2, keydown: 4, input: 8, focusin: 16, focusout: 32, pointerenter: 64, pointerleave: 128, pointermove: 256 };

function heard(event) {
	const element = event.currentTarget, { id } = numbers.get(element);
	let number = 0, words = "";
	if (event.type === "keydown") words = event.key.toLowerCase();
	else if (event.type === "input") words = element.value;
	else if (event.type === "focusin") number = element.matches(":focus-visible") ? 1 : 0;
	else if (event.type === "focusout") number = element.contains(event.relatedTarget) ? 1 : 0;
	const answer = enter(() => lend([words], (w, wl) => game.sultan_event(app, id, KINDS_OF[event.type], number, w, wl)));
	if (answer & 1) event.preventDefault();
	if (answer & 2) event.stopPropagation();
}

const dom = {
	sc_dom_make(id, parent, before, t, tl) {
		const tag = text(t, tl), into = elements.get(parent);
		const element = !tag ? document.createTextNode("") : tag === "svg" || into?.namespaceURI === SVG ? document.createElementNS(SVG, tag) : document.createElement(tag);
		known(id, element);
		put(element, parent, before);
	},
	sc_dom_html(id, parent, before, m, ml) {
		const element = made(text(m, ml));
		known(id, element);
		put(element, parent, before);
	},
	sc_dom_swap(id, m, ml) {
		const element = made(text(m, ml));
		elements.get(id)?.replaceWith(element);
		known(id, element);
	},
	sc_dom_place(id, parent, before) { put(elements.get(id), parent, before); },
	sc_dom_drop(id) {
		const element = elements.get(id);
		elements.delete(id);
		element?.remove();
	},
	sc_dom_text(id, t, tl) { elements.get(id).textContent = text(t, tl); },
	sc_dom_attr(id, n, nl, v, vl) {
		const element = elements.get(id), name = text(n, nl), value = text(v, vl);
		if (name === "value" && element instanceof HTMLInputElement) {
			if (element.value !== value) element.value = value;
		} else element.setAttribute(name, name === "src" ? address(value) : value);
	},
	sc_dom_unattr(id, n, nl) { elements.get(id).removeAttribute(text(n, nl)); },
	sc_dom_style(id, n, nl, v, vl) { elements.get(id).style.setProperty(text(n, nl), text(v, vl)); },
	sc_dom_listen(id, kinds) {
		const element = elements.get(id), about = numbers.get(element);
		for (const [type, kind] of Object.entries(KINDS_OF)) {
			if (kinds & kind && !(about.kinds & kind)) element.addEventListener(type, heard);
			else if (!(kinds & kind) && about.kinds & kind) element.removeEventListener(type, heard);
		}
		about.kinds = kinds;
	},
	sc_dom_focus(id) { elements.get(id)?.focus(); },
	sc_dom_remember() { focused = document.activeElement; },
	sc_dom_give_back() {
		if (focused?.isConnected) focused.focus?.();
		focused = null;
	},
	sc_dom_bounds(id, left, top, right, bottom) {
		const box = elements.get(id)?.getBoundingClientRect?.() ?? { left: 0, top: 0, right: 0, bottom: 0 };
		setFloat(left, box.left);
		setFloat(top, box.top);
		setFloat(right, box.right);
		setFloat(bottom, box.bottom);
	},
	sc_dom_find_bounds(s, sl, out, long) {
		const found = [...document.querySelectorAll(text(s, sl))].slice(0, long >> 2);
		look();
		found.forEach((element, i) => {
			const box = element.getBoundingClientRect();
			F64.set([box.left, box.top, box.right, box.bottom], (out >>> 3) + i * 4);
		});
		return found.length;
	},
};

// ---- sounds ---------------------------------------------------------------------------------------------------------

let audio = null, noise = null, output = null;

/** One loudness that swells from nothing to `loud` at `peak` and fades until `end`. */
function swell(loud, start, peak, end) {
	const gain = audio.createGain();
	gain.gain.setValueAtTime(0.0001, start);
	gain.gain.exponentialRampToValueAtTime(loud, peak);
	gain.gain.exponentialRampToValueAtTime(0.0001, end);
	gain.connect(output);
	return gain;
}

const sound = {
	sc_sound_open(loud) {
		try {
			audio ??= new AudioContext();
			if (audio.state === "suspended") void audio.resume();
		} catch { return 0; }
		output = audio.createGain();
		output.gain.value = loud;
		output.connect(audio.destination);
		return 1;
	},
	sc_sound_rustle(at, length, pitch, loud) {
		if (!noise) {
			noise = audio.createBuffer(1, audio.sampleRate, audio.sampleRate);
			const values = noise.getChannelData(0);
			for (let i = 0; i < values.length; i++) values[i] = Math.random() * 2 - 1;
		}
		const start = audio.currentTime + at, source = audio.createBufferSource(), band = audio.createBiquadFilter();
		source.buffer = noise;
		band.type = "bandpass";
		band.frequency.value = pitch;
		band.Q.value = 0.8;
		source.connect(band).connect(swell(loud, start, start + length * 0.3, start + length));
		source.start(start, Math.random() * 0.6, length + 0.02);
	},
	sc_sound_tone(at, length, from, to, loud) {
		const start = audio.currentTime + at, source = audio.createOscillator();
		source.frequency.setValueAtTime(from, start);
		source.frequency.exponentialRampToValueAtTime(to, start + length);
		source.connect(swell(loud, start, start + 0.004, start + length));
		source.start(start);
		source.stop(start + length + 0.02);
	},
};

// ---- what the player does -------------------------------------------------------------------------------------------

const pointer = (what, event, by = event.button ?? 0) => enter(() => game.sultan_pointer(app, what, event.clientX, event.clientY, by));

map.addEventListener("pointerdown", (event) => {
	event.preventDefault();
	map.focus({ preventScroll: true });
	try { map.setPointerCapture(event.pointerId); } catch { /* the pointer is gone already */ }
	pointer(0, event);
});
map.addEventListener("pointermove", (event) => pointer(1, event));
map.addEventListener("pointerup", (event) => pointer(2, event));
map.addEventListener("pointerleave", (event) => pointer(3, event));
map.addEventListener("wheel", (event) => {
	event.preventDefault();
	pointer(4, event, event.deltaY);
}, { passive: false });
map.addEventListener("contextmenu", (event) => event.preventDefault());
map.addEventListener("webglcontextlost", restart);

window.addEventListener("pointermove", (event) => pointer(5, event));
window.addEventListener("pointerdown", (event) => { if (!event.target.closest?.(".sc-tip")) pointer(6, event); }, true);

const face = elements.get(1);
// a click on a button leaves the focus where it was, so that the keys go on steering the game
face.addEventListener("mousedown", (event) => { if (event.target.closest("button, [role=option]")) event.preventDefault(); });
face.addEventListener("contextmenu", (event) => event.preventDefault());

function key(what, event) {
	const at = event.target instanceof Element ? event.target : null;
	return enter(() => lend([event.key.toLowerCase()], (k, kl) => game.sultan_key(app, what, k, kl, at?.closest("input") ? 1 : 0, at?.closest("button, input, select") ? 1 : 0)));
}
window.addEventListener("keydown", (event) => {
	if (event.key === "Tab") return stayInside(event);
	if (event.ctrlKey || event.metaKey || event.altKey) return;
	if (key(1, event)) event.preventDefault();
});
window.addEventListener("keyup", (event) => key(0, event));
window.addEventListener("blur", () => enter(() => game.sultan_away(app, 0)));
window.addEventListener("pagehide", () => enter(() => game.sultan_away(app, 1)));

/** Tab goes round inside an open dialog. */
function stayInside(event) {
	const box = event.target.closest?.(".sc-dialog");
	if (!box) return;
	const buttons = [...box.querySelectorAll("button")];
	if (!buttons.length) return;
	const edge = event.shiftKey ? buttons[0] : buttons.at(-1);
	if (document.activeElement !== edge && document.activeElement !== box) return;
	event.preventDefault();
	(event.shiftKey ? buttons.at(-1) : buttons[0]).focus();
}

const resize = () => enter(() => game.sultan_resize(app, window.innerWidth, window.innerHeight, window.devicePixelRatio || 1));
window.addEventListener("resize", resize);

// ---- off we go ------------------------------------------------------------------------------------------------------

/** The files of the game, in the order of FILES in game/play/game.blood. */
const FILES = ["shaders.glsl", "world.json", "relief.bin", "building-kit.json", "folk-models.json", "rock-models.json", "countryside.json", "landscape.bin", "coast.bin", "mountains.bin", "scene.json", "scene.bin", "trees.glb"];

function kept(name) {
	try { return localStorage.getItem(name) ?? ""; } catch { return ""; }
}

/** Keeps the game's files in the browser, so that the next visit starts at once and works without a connection, see public/sw.js. */
function keepForLater() {
	if (!("serviceWorker" in navigator)) return;
	navigator.serviceWorker.register("sw.js", { updateViaCache: "none" })
		.then(() => navigator.serviceWorker.ready)
		.then(({ active }) => {
			// on the first visit most files were loaded before the worker could see them
			setTimeout(() => active?.postMessage(performance.getEntriesByType("resource").map((entry) => entry.name)), 15000);
		})
		.catch((error) => console.warn("The game could not be kept for offline play", error));
}

async function start() {
	if (!gl) throw new Error("This browser has no WebGL 2");
	const files = FILES.map((name) => fetched(`/data/${name}`));
	for (const file of files) file.catch(() => {}); // the first failure is reported below
	hireEarly();
	const env = { ...shell, ...graphics, ...pens, ...page, ...dom, ...sound };
	const module = await WebAssembly.instantiateStreaming(fetch("sultan.wasm"), { env });
	game = module.instance.exports;
	game.__wasm_call_ctors?.();
	const still = matchMedia("(prefers-reduced-motion: reduce)").matches ? 1 : 0;
	const settings = ["-graphics", "-graphics-settled", "-scale", "-prefs", "-ruler"].map((name) => kept(`sultan-chronicles${name}`));
	app = BigInt.asUintN(64, lend(settings, (...at) => game.sultan_start(...at, still)));
	if (!app) throw new Error("The game could not start");
	resize();

	const frame = () => {
		if (broken) return;
		requestAnimationFrame(frame);
		startMeasuring();
		enter(() => game.sultan_frame(app, performance.now(), document.hidden ? 1 : 0));
		stopMeasuring();
	};
	requestAnimationFrame(frame);
	await Promise.all(files.map(async (file, i) => {
		const bytes = await file;
		feed(FILES[i], bytes);
		release(bytes);
	}));
}

start().catch((error) => {
	console.error("Failed to load the game:", error);
	fail();
});
keepForLater();
