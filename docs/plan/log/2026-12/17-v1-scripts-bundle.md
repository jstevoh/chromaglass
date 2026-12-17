# 50d-5b-3, 46d, 46e-7e-2: the V1 scripts bundle

Ships: 50d-5b-3

**50d-5b-3.** The engine's inbox already opened from the page's Seed, Clear and Drain counts; nothing
held it. `npm run enginestate` gains a line that opens an inbox mid-show with counts 3/5/7, reads
nothing pending, then one clear pends exactly one, and greps that the page, the worker and the host
and the page's inbox each pass the counts on (comments stripped before the grep). Breaking the inbox
(the clear count forced to 0) or the host (counts zeroed) turns it red; both were tried and reverted.
`npm run draftwall` now presses Clear twice in Live before the build ships (the wall's engine and a
receiver 0 → 2), then reads the Preview copy's engine, which opens mid-show, through a new `?debug`
hook `chromaglassDraftDebug()`: it opens at the desk's 2, not 0. Zeroing the counts the page opens its
inbox with (`components/plateInbox.ts`) turns that line red (copy 0, desk 2) and enginestate's too;
reverted. 22 of 22.

**46d.** `npm run stages` takes `--looks a,b` or `--looks all` (every id in `src/presets.ts`, an unknown
id refused) and `--json`, loads each look fresh at the same pinned grid and prints one table, costliest
step first. The reading is the Air's (docs/plan/needs/46d-stages-every-look-air.md).

**46e-7e-2.** `npm run framecost` reads the carry watch (capped steps, peak, the fastest face) with the
grid and rate every five seconds and prints a "carries" line per look: capped steps over the quiet
run, the cells a step asked at the held rung, the grid or rate drops that came beside capped steps,
and the governor's moves made for the carries. The Air's read at Speed 0.3 is owed
(docs/plan/needs/46e-7e-2-carries-speed-air.md).

## Found
- **50d-5b-5** The plain `OpenMsg` (src/engine/messages.ts, used by the Dawn plate) still carries no
  Seed/Clear/Drain counts, so an engine opened mid-show that way would replay every press since the
  page loaded. The worker's open already carries them.

## Notes
- **46d** Tooling only; the item stays open until the Air's table is read. Under software WebGPU in a
  cloud session the script never sees `chromaglassDebug().webgpu` (main's own script fails the same
  way): the renderer is not up when it reads, so the loop was checked by syntax and the unknown-id refusal.
- **46e-7e-2** Tooling only; "Classic and Lava Pop" in the row are one look (Classic is shown as Lava
  Pop), so the read takes Lava Lamp as the second.
