#!/usr/bin/env bash
# dawn.node with an IOSurface import, for the Mac app's plate helper (PLAN 13-native-6a).
#
#   bash mac/dawn/build.sh            builds into ~/cg-scratch/dawn (or $CG_DAWN_DIR), prints the dawn.node path
#
# The npm `webgpu` package's own build (dawn-gpu/node-webgpu, at the version
# scripts/dawnplate.mjs pins), so the Dawn is the one the cloud's offscreen run
# uses, with four edits made by mac/dawn/apply.mjs: DawnIOSurface.cpp copied
# into Dawn's node binding and listed in its CMake target, `importIOSurface`
# (and, PLAN 13-native-6a-1, `importIOSurfaceByPort`, the same import for a
# surface the app hands as a mach port) exported beside `create`, every device
# asking for Dawn's IOSurface and MTLSharedEvent features where the adapter has
# them, and the repair to its buffer mapping (PLAN 13-native-9e) without which
# the helper dies with exit 11. Arm64 only (the package builds both Mac
# architectures; the app runs on Apple silicon). The last step runs
# scripts/dawnmaps.mjs on what was built, and a dawn.node that still dies there
# ends the build red.
#
# A Mac only, with Xcode or its Command Line Tools, CMake, Go (Dawn's IDL
# generator) and Python 3: `brew install cmake go` (Ninja comes with Dawn).
# It fetches depot_tools and Dawn's
# dependencies (several GB) and builds for twenty minutes or so on an M-series
# Mac the first time; a second run reuses both and rebuilds only what changed.
#
# It builds for macOS 26 (MACOSX_DEPLOYMENT_TARGET, 26.0 unless the caller sets
# another), the floor the packed Mac app declares (LSMinimumSystemVersion):
# scripts/macpack.mjs packs this dawn.node into the signed app beside its own
# Node (PLAN 13-native-6b-14d) and refuses one whose minos is newer, because a
# Mac with Xcode's newest SDK otherwise stamps the SDK's own version on it and
# a Mac one version back would fail to load it. CMake reads the target only
# when it first makes the project, so the target is stamped beside the build
# and a different one makes the project afresh, never a --compile-only.
set -euo pipefail
export MACOSX_DEPLOYMENT_TARGET="${MACOSX_DEPLOYMENT_TARGET:-26.0}"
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
STAMP=out/cmake-release/.cg-deployment-target
if [ -f out/cmake-release/build.ninja ] && [ "$(cat "$STAMP" 2>/dev/null)" = "$MACOSX_DEPLOYMENT_TARGET" ]; then
  node build/build.js --compile-only
else
  node build/build.js
  echo "$MACOSX_DEPLOYMENT_TARGET" > "$STAMP"
fi
OUT="$SRC/dist/darwin-universal/dawn.node"
node -e "const d = require('$OUT'); for (const f of ['importIOSurface', 'importIOSurfaceByPort']) if (typeof d[f] !== 'function') { console.error('built, but no ' + f); process.exit(1); }"
# To stderr: this script's one line of output is the path its callers read.
CG_DAWN_NODE="$OUT" node "$HERE/../../scripts/dawnmaps.mjs" --only-built >&2
echo "$OUT"
