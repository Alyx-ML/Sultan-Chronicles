# Sultan Chronicles

A grand strategy game of eight Sultans, in the browser. Written in [Blood](https://github.com/anomalyco/blood) and compiled to WebAssembly.

Build (needs the Blood toolchain in `.blood/`, a Clang that can make wasm32, and `wasm-ld`):

```bash
./build.sh
```

Play on http://localhost:3000:

```bash
./build/sultan-server public 3000
```

The code is described in [AGENTS.md](AGENTS.md).
