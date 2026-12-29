#!/bin/sh
# Puts Babylon's KTX2 decoder where the game can load it without another server. To be run again when Babylon is updated.
set -e
cd "$(dirname "$0")/../.."
from=node_modules/@babylonjs/ktx2decoder
mkdir -p public/ktx
entry=$(mktemp -d)/decoder.js
echo "import * as decoder from \"$PWD/$from/index.js\"; globalThis.KTX2DECODER = decoder;" > "$entry"
bun build "$entry" --format=iife --minify --target=browser --outfile=public/ktx/decoder.js
cp $from/wasm/*.wasm $from/wasm/msc_basis_transcoder.js $from/NOTICE.md public/ktx/
cp $from/license.md public/ktx/LICENSE.md
cp $from/wasm/license.md public/ktx/LICENSE-wasm.md
