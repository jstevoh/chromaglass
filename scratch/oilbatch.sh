#!/bin/sh
# The 128² oil lab checks, run in this tree; one line of totals each plus every FAIL line.
OUT=$1; mkdir -p "$OUT"
for c in rimhold dropcolour oillift bodies satellites splitcarry lavawax soap soapbreak rimdye heat bubbleair; do
  timeout 1200 npm run -s $c > "$OUT/$c.log" 2>&1; echo "$c exit $? $(grep -E 'checks passed|passed' "$OUT/$c.log" | tail -1)" >> "$OUT/summary.txt"
  grep FAIL "$OUT/$c.log" | cut -c1-400 >> "$OUT/summary.txt"
done
echo DONE >> "$OUT/summary.txt"
