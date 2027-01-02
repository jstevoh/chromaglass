#!/bin/bash
# scratch/sweep.sh <out dir> <variants...>: the probe for each, short lines only, then the source back.
out=$1; shift; mkdir -p "$out"
for v in "$@"; do
  git checkout -q -- src; node scratch/variant.mjs $v || exit 1
  TAG=$v ARMS=${ARMS:-deep,thin} CASES=${CASES:-hand} node scratch/gapprobe.mjs > "$out/$v.log" 2>&1
  for c in $CHECKS; do node scripts/$c.mjs > "$out/$v-$c.log" 2>&1; done
done
git checkout -q -- src
grep -h "poured edge\|+0.09\|+0.12\|ferro \|step 360" $(for v in "$@"; do echo "$out/$v.log"; done) | sed 's/, dye alone[^,]*$//; s/(dye alone [^)]*)//'
for v in "$@"; do for c in $CHECKS; do echo "== $v $c"; grep -E "ok|FAIL|✓|✗|passed" "$out/$v-$c.log" | cut -c1-420; done; done
