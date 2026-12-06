#!/bin/sh
# lavacycle on the fix, then the 128² diagnostic: the fix against 53-3's law alone.
OUT=${1:-$HOME/cg-scratch/lava-fix-19ak28c/fix1}
mkdir -p "$OUT"
npm run lavacycle > "$OUT/lavacycle.txt" 2>&1
for ch in main law; do
  node scratch/lavadiag.mjs --mode=swell --ch=$ch --seconds=120 --out="$OUT/look-$ch.txt" > "$OUT/look-$ch.log" 2>&1 &
  node scratch/lavadiag.mjs --mode=no-swell --ch=$ch --seconds=60 --out="$OUT/noswell-$ch.txt" > "$OUT/noswell-$ch.log" 2>&1 &
  node scratch/lavadiag.mjs --mode=no-cold --ch=$ch --seconds=120 --out="$OUT/nocold-$ch.txt" > "$OUT/nocold-$ch.log" 2>&1 &
done
wait
npm run oilpace > "$OUT/oilpace.txt" 2>&1
npm run lavaround > "$OUT/lavaround.txt" 2>&1
cat "$OUT"/*.txt > "$OUT/all.txt"
