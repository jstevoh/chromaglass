#!/bin/sh
# The look and the no-swell lab at 256² and 384², main's oil pace and the old one.
OUT=${1:-$HOME/cg-scratch/lava-fix-19ak28c/diag2}
mkdir -p "$OUT"
for n in 256 384; do
  for ch in main old; do
    node scratch/lavadiag.mjs --n=$n --mode=swell --ch=$ch --seconds=90 --out="$OUT/look-$n-$ch.txt" > "$OUT/look-$n-$ch.log" 2>&1 &
    node scratch/lavadiag.mjs --n=$n --mode=no-swell --ch=$ch --seconds=60 --out="$OUT/noswell-$n-$ch.txt" > "$OUT/noswell-$n-$ch.log" 2>&1 &
  done
  wait
done
cat "$OUT"/*.txt > "$OUT/all.txt"
