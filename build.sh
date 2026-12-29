#!/bin/sh
# Builds the game (public/sultan.wasm) and the server (build/sultan-server).
set -e
cd "$(dirname "$0")"
BLOOD=$(ls -d "$PWD"/.blood/toolchains/*/blood | tail -1)
export BLOOD_WASM_LD="${BLOOD_WASM_LD:-$(command -v wasm-ld)}"
# Apple's Clang knows wasm32; Homebrew's 23.1.5 is known to miscompile loops
[ -x /usr/bin/clang ] && export BLOOD_CC="${BLOOD_CC:-/usr/bin/clang}"
mkdir -p build
(cd game && "$BLOOD" build sultan.root --release --target wasm32-unknown-unknown --emit cdylib -o ../public/sultan.wasm)
(cd server && "$BLOOD" build sultan_server.main --release -o ../build/sultan-server)
