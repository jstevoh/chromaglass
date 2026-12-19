# 50c-2c: the crash log and the readField harnesses with the engine in its worker

Ships: 50c-2c

**50c-2c.** Under `?engine=worker` the page's `chromaglassDebug()` is a copy of the worker's
report, one call behind and with its methods gone, so a harness that called `readField`,
`fluids`, the governor or `crash`'s methods died on the first read. Measured before, with the
old harnesses and `&engine=worker` added: `npm run crash` stopped at its first report read
(`TypeError: Cannot read properties of null (reading 'crash')`) and `npm run oillaid`'s app half
in `stepped` (`… (reading 'fluids')`).

Of the two ways the item offered (name each method as a `debugCall` read in `reportParts.ts`,
or read the engine where it lives), the harnesses now read the engine where it lives: the new
`scripts/engineside.mjs` (`engineSide(page)`, `onWorker()`, `workerQuery()`) evaluates in the
engine worker's own global when a harness is given `-- --worker` (or `CG_ENGINE=worker`) and in
the page otherwise, so `readField`, `fluids` and the governor are the live objects on both paths
and no report key had to grow a cross-seam call. The desks' hooks (`chromaglassApplyPreset`,
`chromaglassSettings`) stay on the page, where the desks call them from.

The crash log could not be read that way, because it was two logs: the worker kept its own ring
(the engine's lines, its heartbeat, its GPU part) and the page kept another (the app's lines and
the report's look), and the report sheet showed only the page's. Now the worker carries its log to
the page (`crashLog.carryTo(send)` in `runEngine`, a `crashLog` message on the worker lane, and
`crashLog.carried(carry)` in `plateWorker.ts`): each engine line lands in the page's one ring with
the engine's snapshot, and the heartbeat's frames and snapshot ride every half second when they
changed. A carried line is tagged `via: 'worker'` in the ring (`CrashEntry.via`), so a check, and
whoever reads a report, can tell an engine line that crossed from one the page wrote itself.
`crash` is a `page` part in `reportParts.ts` now.

After: `PW_WEBGPU=1 node scripts/crash.mjs` 21 of 21 (19 of 19 before, plus two new lines: an
engine's `console.error` lands in the page's log with the engine's snapshot, and both are on disk
in the one ring), and `-- --worker` 21 of 21. `npm run oillaid`'s app half 15 of 15 on both paths
in a cloud session (Lava Lamp opened 6.67% / again 6.67%, Clock Glass 8.24 / 9.19%, Splodascope
26.15 / 26.84%, the same numbers either way). Its launch is `present` (headed into Xvfb, as the
other app harnesses run) instead of headless: headless, software WebGPU lost its device between
the first steps and the first read (`mapAsync`: "A valid external Instance reference no longer
exists"), on main as well, so this half was the Mac's alone. `regrid` and the other lab
harnesses never open the app, so `?engine=worker` does not reach them; regrid runs as before.

The worker variants are entries in `scripts/checks.json`, so the Mac runs them on main's deploy
beside the page ones: `node scripts/crash.mjs --worker` (shard tools) and `npm run oillaid --
--worker` (shard open). One check-skeptic pass found five ways these could pass on nothing, all
fixed: the worker variants ran nowhere (the two entries); the engine-line check took any line with
a snapshot (it now needs `via: 'worker'`, an engine label that is not `none` and the worker's own
rung); the throw-frames check counted beats on the page's lagging copy (it counts them in the
worker); `engineSide`'s wait swallowed every error (it now swallows only a page or worker going
away); and oillaid's second reading could come before the worker had laid the look again (it now
waits for the solver's clear count, `speciesClears`, to move after the cue). On a Mac a plate that
does not draw fails `crash` instead of skipping its device checks. Rerun after the fixes:
`crash` 21 of 21 on both paths, `oillaid` 15 of 15 on both paths (Splodascope again 26.82% on
the worker path, 26.84% on the page's; the rest the same).

## Found
- **50c-2d** (S, open): `bottles`, `bubbles` and `dyeprobe` still read the engine through the
  page's report, so they need `?engine=worker` off. `bottles` sets `window.__bottleTest`, which
  `src/sim/tools.ts` reads in the engine's thread, and spies on the fluids' methods, so its setup
  must move to the worker through `scripts/engineside.mjs`; `bubbles` photographs through
  `frame.mjs`'s `__cgShot`, which falls back to `drawImage` without the renderer's `grabFrame`, so
  `frame.mjs` needs the worker's grab first; `dyeprobe` is a Mac probe on `chromaglassRender`.
- **50c-2e** (S, open): on the worker path the page's crash reports lack the `gpu` and `grab`
  parts, which only the worker provides (`start.ts`); carry them as the lines are carried, or ask
  the worker for them when a report is made.

## Notes
- **50c-2**: `scripts/engineside.mjs` is the way any app harness reads the engine on the worker
  path; a harness converted to it takes `-- --worker`.
