#!/bin/zsh
# The Metal re-plan's measurements (2026-12-08). Run from the repository root under the film lock:
#   node ~/cg-scratch/bin/maclock.mjs run --label "metal-replan" --timeout 7200 -- zsh metal-bench/run.sh   (or CG_ROOT=<clone> zsh <dir>/run.sh)
# Writes to $OUT_DIR (default ~/cg-scratch/metal-replan/<host>), DONE last.
set -u
ROOT=${CG_ROOT:-$(pwd)}
BENCH=${0:A:h}
export CG_ROOT=$ROOT
HOST=$(scutil --get LocalHostName 2>/dev/null || hostname)
export OUT_DIR=${OUT_DIR:-$HOME/cg-scratch/metal-replan/$HOST}
mkdir -p $OUT_DIR
rm -f $OUT_DIR/DONE
exec > >(tee -a $OUT_DIR/run.log) 2>&1
echo "start $(date) $(git rev-parse --short HEAD) on $HOST"
system_profiler SPDisplaysDataType SPHardwareDataType 2>/dev/null | grep -E "Chip|Cores|Memory|Resolution|Refresh|Model Name" > $OUT_DIR/machine.txt
pmset -g batt | head -2 >> $OUT_DIR/machine.txt

cd $BENCH
swiftc -O DispatchBench.swift -o $OUT_DIR/dispatchbench && $OUT_DIR/dispatchbench > $OUT_DIR/metal.json || echo "FAIL metal bench"
swiftc -O WKBench.swift -o $OUT_DIR/wkbench && $OUT_DIR/wkbench dispatch-body.js > $OUT_DIR/webkit.json || echo "FAIL webkit bench"
cd $ROOT
node $BENCH/webgpu-dispatch.mjs > $OUT_DIR/chromium.json || echo "FAIL chromium bench"
echo "benches done $(date)"

if [[ ${SKIP_APP:-0} != 1 ]]; then
  npm run build > $OUT_DIR/build.log 2>&1 || echo "FAIL site build"
  swift build --package-path mac --product ChromaGlassNative > $OUT_DIR/swift-build.log 2>&1 || echo "FAIL swift build"
  for g in 768 1024; do
    for r in 1 2; do node scripts/stages.mjs --grid $g --seconds 20 > $OUT_DIR/stages-$g-$r.txt 2>&1 || echo "FAIL stages $g"; done
  done
  for s in ${=SIMS:-512 768 1024}; do
    node $BENCH/speed.mjs --sim=$s --order=NCNC --view=1440x805x2 --warm=15000 --measure=45000 || echo "FAIL speed $s"
  done
  SIMS=${${SIMS:-512 768 1024}// /,} node $BENCH/summarize.mjs > $OUT_DIR/speed-table.md 2>&1
fi
echo "end $(date)"
touch $OUT_DIR/DONE
