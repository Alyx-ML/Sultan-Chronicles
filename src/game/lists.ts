/**
 * Lists of numbers for the points of models. An ordinary list takes twice the room and leaves a copy behind every time it
 * grows; the browser clears those away late, so building the map with them left hundreds of megabytes in the tab.
 */

const FIRST = 256;
/** Rooms that lists have grown out of, for the next ones, by size. */
const spare = new Map<number, ArrayBuffer[]>();

abstract class List<T extends Float32Array | Uint32Array> {
	public length = 0;
	protected abstract readonly _of: { new (buffer: ArrayBuffer): T };
	private _room: T | null = null;
	/** The room that packed() handed out: it belongs to a mesh. */
	private _given: T | null = null;

	public get data(): T {
		return (this._room ??= this._take(FIRST));
	}

	/** Makes sure that `more` numbers fit and returns where they start. */
	public reserve(more: number): number {
		const at = this.length, needed = at + more, old = this.data;
		if (needed > old.length) {
			let size = FIRST;
			while (size < needed) size *= 2;
			this._room = this._take(size);
			this._room.set(old.subarray(0, at));
			this._leave(old);
		}
		this.length = needed;
		return at;
	}

	public push(a: number, b: number, c?: number, d?: number): void {
		const at = this.reserve(c === undefined ? 2 : d === undefined ? 3 : 4), data = this.data;
		data[at] = a;
		data[at + 1] = b;
		if (c !== undefined) data[at + 2] = c;
		if (d !== undefined) data[at + 3] = d;
	}

	/** The numbers in a room of just their size, which the list shares until it grows. */
	public packed(): T {
		const old = this.data;
		if (old === this._given) return old;
		const packed = old.slice(0, this.length) as T;
		this._leave(old);
		return (this._room = this._given = packed);
	}

	private _take(size: number): T {
		return new this._of(spare.get(size)?.pop() ?? new ArrayBuffer(size * 4));
	}

	private _leave(room: T): void {
		const size = room.length;
		// packed ones belong to a mesh by now
		if (size < FIRST || room === this._given) return;
		spare.set(size, [...(spare.get(size) ?? []), room.buffer as ArrayBuffer]);
	}
}

export class Floats extends List<Float32Array> {
	protected readonly _of = Float32Array as unknown as { new (buffer: ArrayBuffer): Float32Array };
}

export class Indices extends List<Uint32Array> {
	protected readonly _of = Uint32Array as unknown as { new (buffer: ArrayBuffer): Uint32Array };
}

/** Lets go of the spare rooms when the map stands. */
export function forgetLists(): void {
	spare.clear();
}
