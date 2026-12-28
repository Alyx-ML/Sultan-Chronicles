import { Vector3, Matrix } from "babylonjs";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
export async function main(editor) {
	const s = editor.layout.preview.play.scene;
	const e = s.getEngine();
	const canvas = Array.from(document.querySelectorAll("canvas")).find((c) => c.width === e.getRenderWidth());
	const box = canvas.getBoundingClientRect();
	const ui = s.textures.find((t) => t.name === "StrategyUI");
	const out = [];
	const game = s.getTransformNodeByName("StrategyGame");
	const fire = (type, x, y, button) => canvas.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 1, pointerType: "mouse", isPrimary: true, clientX: box.x + x, clientY: box.y + y, button: type === "pointermove" ? -1 : button, buttons: type === "pointerdown" ? (button === 2 ? 2 : 1) : 0 }));
	const click = async (x, y, button = 0) => { fire("pointermove", x, y, button); await wait(80); fire("pointerdown", x, y, button); await wait(80); fire("pointerup", x, y, button); await wait(350); };
	const gui = (label) => ui.getDescendants(false, (c) => c.text !== undefined && String(c.text).startsWith(label) && c.isVisible).filter((c) => { for (let p = c; p; p = p.parent) if (!p.isVisible) return false; return true; });
	const project = (m) => { const p = Vector3.Project(m.getAbsolutePosition(), Matrix.Identity(), s.getTransformMatrix(), s.activeCamera.viewport.toGlobal(e.getRenderWidth(), e.getRenderHeight())); const h = e.getHardwareScalingLevel(); return [p.x * h, p.y * h]; };
	for (const [kind, arg, button] of STEPS_LIST) {
		if (kind === "gui") {
			const c = gui(arg)[button || 0];
			if (!c) { out.push("NO GUI " + arg); continue; }
			const h = e.getHardwareScalingLevel();
			await click(c.centerX * h, c.centerY * h);
			out.push("clicked " + c.text);
		} else if (kind === "mesh") {
			const m = s.getMeshByName(arg);
			if (!m) { out.push("NO MESH " + arg); continue; }
			const [x, y] = project(m);
			await click(x, y, button || 0);
			out.push(`${button === 2 ? "right-" : ""}clicked ${arg} at ${Math.round(x)},${Math.round(y)}`);
		} else if (kind === "wait") await wait(arg);
		else if (kind === "wheel") { for (let i = 0; i < Math.abs(arg); i++) canvas.dispatchEvent(new WheelEvent("wheel", { bubbles: true, cancelable: true, deltaY: Math.sign(arg) * 100, clientX: box.x + 400, clientY: box.y + 500 })); await wait(900); }
		else if (kind === "read") out.push(ui.getDescendants(false, (c) => c.text && c.isVisible).filter((c) => { for (let p = c; p; p = p.parent) if (!p.isVisible || p.notRenderable) return false; return true; }).map((c) => c.text).filter((t) => t.length > 5).slice(0, 40).join(" | "));
	}
	return JSON.stringify(out);
}
