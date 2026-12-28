// bun tools/interface-art/arms.tsx OUT: draws every realm's banner flat, for render.py to hang in the wind
import { renderToStaticMarkup } from "react-dom/server";
import sharp from "sharp";
import { worldData } from "../../src/data/world-data";
import { armsOf } from "../../src/game/heraldry";
import { Banner } from "../../src/interface/banner";

for (const r of worldData.realms) {
	const svg = renderToStaticMarkup(<Banner arms={armsOf(r)} width={600} />).replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg"');
	await sharp(Buffer.from(svg)).png().toFile(`${process.argv[2]}/arms-${r.id}.png`);
}
// plain grey cloth, whose folds src/game/flags.ts lays over the arms a player designs
await sharp({ create: { width: 600, height: 400, channels: 3, background: "#808080" } }).png().toFile(`${process.argv[2]}/arms-cloth.png`);
