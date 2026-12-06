#!/bin/sh
# Six labs side by side: the look, no swelling, no cool glass; each at main's oil pace and at the old (pre-53-3) one.
OUT=${1:-$HOME/cg-scratch/lava-fix-19ak28c/diag}
mkdir -p "$OUT"
for ch in main old; do
  node scratch/lavadiag.mjs --mode=swell --ch=$ch --seconds=120 --out="$OUT/look-$ch.txt" > "$OUT/look-$ch.log" 2>&1 &
  node scratch/lavadiag.mjs --mode=no-swell --ch=$ch --seconds=60 --out="$OUT/noswell-$ch.txt" > "$OUT/noswell-$ch.log" 2>&1 &
  node scratch/lavadiag.mjs --mode=no-cold --ch=$ch --seconds=120 --out="$OUT/nocold-$ch.txt" > "$OUT/nocold-$ch.log" 2>&1 &
done
wait
cat "$OUT"/*.txt > "$OUT/all.txt"
