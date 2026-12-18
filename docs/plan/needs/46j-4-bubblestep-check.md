# 46j-4: tighten bubbles eargc bar and add busier touching/merging field line
Need: check
Item: 46j-4
Waits: check line owed: eargc bubbles line tightened under 50 B and busier 20-bubble touching/merging field line added (46j-4)
Added: 2026-12-17

Add to `scripts/eargc.mjs`:
1. Lower the existing 12-bubble `46j` bar from `400` B to `50` B a bubble a step (reads `10 B` on branch vs `50 B` on main `fc62e5b8`).
2. Add a busier 20-bubble touching/merging/straining field check line (warmed across merges, bar e.g. `20 B` a bubble a step; main `fc62e5b8` reads `159.8 B` and fails, branch reads `1.3 B`).
