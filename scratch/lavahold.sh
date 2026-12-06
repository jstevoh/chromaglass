#!/bin/sh
# The no-cold and no-swell labs at 128² across the hold grid, and the no-cold lab at 256² and 384².
OUT=${1:-$HOME/cg-scratch/lava-fix-19ak28c/hold1}
mkdir -p "$OUT"
for h in 160 192 224; do
  node scratch/lavadiag.mjs --mode=no-cold --hold=$h --seconds=70 --out="$OUT/nocold-$h.txt" > "$OUT/nocold-$h.log" 2>&1 &
  node scratch/lavadiag.mjs --mode=no-swell --hold=$h --seconds=60 --out="$OUT/noswell-$h.txt" > "$OUT/noswell-$h.log" 2>&1 &
done
wait
for h in 288 320 352; do
  node scratch/lavadiag.mjs --mode=no-cold --hold=$h --seconds=70 --out="$OUT/nocold-$h.txt" > "$OUT/nocold-$h.log" 2>&1 &
  node scratch/lavadiag.mjs --mode=no-swell --hold=$h --seconds=60 --out="$OUT/noswell-$h.txt" > "$OUT/noswell-$h.log" 2>&1 &
done
wait
node scratch/lavadiag.mjs --n=256 --mode=no-cold --seconds=70 --out="$OUT/nocold-n256.txt" > "$OUT/nocold-n256.log" 2>&1 &
node scratch/lavadiag.mjs --n=256 --mode=no-cold --ch=old --seconds=70 --out="$OUT/nocold-n256-old.txt" > "$OUT/nocold-n256-old.log" 2>&1 &
node scratch/lavadiag.mjs --n=384 --mode=no-cold --seconds=70 --out="$OUT/nocold-n384.txt" > "$OUT/nocold-n384.log" 2>&1 &
wait
cat "$OUT"/*.txt > "$OUT/all.txt"
