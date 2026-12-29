# Sultan Chronicles

A grand strategy game in the browser, written in Blood (https://github.com/anomalyco/blood) and compiled to WebAssembly.

- `game/`: the whole game. `sim`, `ai`, `save` hold the rules and touch nothing of the browser, so a server can run them too. `root.blood` is the way in from the page.
- `public/glue.js`: passes WebGL 2, canvas, DOM, storage, sound and input on. It decides nothing.
- `server/`: serves `public/`; the place for multiplayer.
- `build.sh`: builds both. The toolchain lies in `.blood/`; read its skill in `.blood/toolchains/*/share/skill/SKILL.md` before writing Blood.
