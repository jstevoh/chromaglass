#!/usr/bin/env bash
# dawn.node with an IOSurface import, for the Mac app's plate helper (PLAN 13-native-6a).
#
#   bash mac/dawn/build.sh            builds into ~/cg-scratch/dawn (or $CG_DAWN_DIR), prints the dawn.node path
#
# The npm `webgpu` package's own build (dawn-gpu/node-webgpu, at the version
# scripts/dawnplate.mjs pins), so the Dawn is the one the cloud's offscreen run
# uses, with three edits made by mac/dawn/apply.mjs: DawnIOSurface.cpp copied
# into Dawn's node binding and listed in its CMake target, `importIOSurface`
# exported beside `create`, and every device asking for Dawn's IOSurface and
# MTLSharedEvent features where the adapter has them. Arm64 only (the package
# builds both Mac architectures; the app runs on Apple silicon).
#
# A Mac only, with Xcode or its Command Line Tools, CMake, Go (Dawn's IDL
# generator) and Python 3: `brew install cmake go` (Ninja comes with Dawn).
# It fetches depot_tools and Dawn's
# dependencies (several GB) and builds for twenty minutes or so on an M-series
# Mac the first time; a second run reuses both and rebuilds only what changed.
set -euo pipefail
for tool in cmake go python3; do
  command -v "$tool" >/dev/null || { echo "mac/dawn/build.sh needs $tool (brew install cmake go)" >&2; exit 1; }
done
HERE="$(cd "$(dirname "$0")" && pwd)"
VERSION="${CG_DAWN_VERSION:-0.6.2}"
DIR="${CG_DAWN_DIR:-$HOME/cg-scratch/dawn}"
SRC="$DIR/node-webgpu-$VERSION"
mkdir -p "$DIR"
if [ ! -d "$SRC/.git" ]; then
  git clone --depth 1 --branch "v$VERSION" https://github.com/dawn-gpu/node-webgpu "$SRC"
fi
cd "$SRC"
git submodule update --init --depth 1
node "$HERE/apply.mjs" "$SRC" "$HERE/DawnIOSurface.cpp"
[ -d node_modules ] || npm install --ignore-scripts --no-audit --no-fund
# build.js makes the project (gclient sync, cmake) and compiles; --compile-only once the project exists.
if [ -f out/cmake-release/build.ninja ]; then
  node build/build.js --compile-only
else
  node build/build.js
fi
OUT="$SRC/dist/darwin-universal/dawn.node"
node -e "const d = require('$OUT'); if (typeof d.importIOSurface !== 'function') { console.error('built, but no importIOSurface'); process.exit(1); }"
echo "$OUT"
