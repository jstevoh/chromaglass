# 55-20: the lost-GPU page and the recovered wording, read on a real GPU
Need: mac
Mac: any
Item: 55-20
Run: npm run crash && node scripts/crash.mjs --worker
Waits: nobody is held; the page and the wording are live. This is the part of their check a cloud session cannot run.
Added: 2026-12-25

1. **55-20** added a mid-show page for a GPU that stays gone (`gpu-stopped`: Try again, Reload, "your set is kept") and the words "The plate stopped, then recovered" on the report button, its chip and its sheet. `scripts/crash.mjs` reads both in sections 4b, 6 and 7.
2. In a cloud session the wording lines (4b) run everywhere, and sections 6 and 7 ran alone on software WebGPU that presents (13 of 13, 2026-12-25). Three things were not read there, and the Mac's `tools` shard is the first place they are:
   - **The whole check in one run on a plate that draws.** Software WebGPU draws a frame every three seconds, and the older sections' 5 s and 15 s waits do not hold at that speed, so the cloud ran the new sections by themselves.
   - **"and the frame it then draws is painted" and "and the frame the reloaded phone draws is painted".** The report gives its picture two seconds; the cloud's plate needs three to draw one, so the report carried no picture and both lines skip there by name. On a Mac they must pass: a Try again or a Reload that came back with the loop turning and the plate black is what they are for.
   - **The same lines with the engine in its worker** (`--worker`). The worker does not present in a cloud session, so sections 6 and 7 skip there. The worker's comeback line has to reach the page's log for the button to change its words, and only this run reads that.
3. Read the two runs' new lines from the first deploy after the merge, or run them by hand: every line from "a stop with no comeback after it is worded as a stop" to "and the frame the reloaded phone draws is painted" should be `ok`, none `skip`. The ladder line should print `2 4 8 16 30 30 30 30` or `1 2 4 8 16 30 30 30 30` (nine asks since 54r-4f).
4. If a painted line is red on the Mac, the fault is the product's (the rebuilt stage is not drawing) and gets its own item; the line is not to be loosened.
