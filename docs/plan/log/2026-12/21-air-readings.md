# 50c-2f, 13-native-2c, 34f-3, 39e, 44l-1c, 54n-10, 54n-11, 55-26: the Air's readings of the night of 2026-12-20

Ships: 50c-2f, 13-native-2c, 34f-3, 39e, 44l-1c, 54n-10, 54n-11, 55-26

The owed `Mac: air` and `Mac: any` readings, taken on the MacBook Air (Apple M4) in a fresh
worktree at `main` `5a4c720df`, under maclock, from 10:32 PM PT. The Air's built-in panel was
mirrored to an external 4K screen, so the show drew on a 1920x1080 screen with no notch.
`npm run needs -- batch --mac air` wrote 20 needs; bash ran 8 of them and then refused the rest
of the script (see Found). The runnable needs after that point went in a second maclock run.

**50c-2f** (`npm run framecost -- --query engine=worker`, exit 0). All three looks ran on the
worker page and none reported "the show never ran steadily", so `untilRunning` came back
`ok: true` inside its 45 s: classic 256² 29.8 steps/s, frame 17.02 ms; chemical-clock 512² 29.8,
17.17 ms (the recording missed 9, 19.6/min); lava-lamp 256² 30.2, 17.11 ms, missed 0. framecost
does not print `waited`, so the start time itself was not read; the before side (main waiting
the full 45 s) cannot be read on main any more, which already carries the fix.

**macshell** (`npm run macshell`, run six times by the batch, one per need, all identical:
287 of 292, exit 1). Answered: 13-native-2c (minimised with a cast open, the wall carries on:
59 paints/s beside a visible show, picture moving); 39e (the helper killed by SIGKILL, written by
name; a crash written as SIGTRAP and the app still dies of it; SIGTERM written and quit with 0);
44l-1c (the native Show menu's 17 titles are all Electron's, none owed; assistant-suggest then
assistant-off goes through the show server and is the one ticked); 54n-10 (the show window joined
the show server as the display: the phone heard Audio Impact 0.5, then 0.63 back); 54n-11
(`PreventUserIdleDisplaySleep "A show is on"` for the app's pid; closing the show with a projector
open quits in 45 ms with code 0 and port 3000 is free 0 ms after). Not answered: 13-native-2f (no
notch on the screen it drew on: `NOT held`), 13-native-3a (host line green: 188928 frames, loudest
0.0416 at 48 kHz; the by-hand half was not taken), S16 (no GPU-process restart in the run).

**55-26** (`npm run readable`, exit 0, screen awake). 10 of 10: 353 views on the desk, phone and
remote, 28371 elements judged, 280 closed parts walked, no words under 12 px or under 60%
opacity, nothing cut. It did not hang at the perform desk as it did on 12-19.

**47p-7c-2l, still waiting** (six `npm run jitter` runs, exits 1 0 1 0 0 1). Hitches/min,
classic / soap-film / oil-and-water / chemical-clock / lava-lamp / ferro-paint: plain (run 4)
369.5 / 53.5 / 212.1 / 52.5 / 58.5 / 110.0; submit (run 2) 47.6 / 31.7 / 29.7 / 237.8 / 40.6 /
61.4; submit (run 5) 44.6 / 56.5 / 572.7 / 513.9 / 40.6 / 64.4. Submit is lower on classic in
both takes (about an eighth) and on ferro-paint; oil-and-water and chemical-clock swing 10x
between the two submit takes. Both twin-beside runs failed their planted misses again.

**53-16, still waiting** (the 11-check chain, exit 1). wgsl, pinch and cellround green; filmrate
FAIL on ask 1 (fastest face 4.47 → 11.17 cells a step, 2.50 times, last 4 steps 2.67, limit 2.4;
the 12-20 read was 2.97), and the `&&` chain stopped before stircount and oilpace.

**The second run** (from 1:33 AM PT, after the queue). 34f-3: `npm run render-app` exit 0 with
`8a.` (Portrait 720: a 720x1280 film, the plate drew 720x1280, unmarked) and `8b.` (the free
site's Portrait 1080 request: a 720x1280 film, drawn at that size, marked) both ok. 38r-11:
`npm run rides` all green; the sheet's falloff is 0.70 of its own bowl's stamp (1.51 → 0.55 cells
against 1.69 → 0.88), so the k ≈ 0.85 bar the need proposes has room; the bar is still to write.
46j-4b and 50c-2d: `bubbles` reads the same two reds on the page and on the worker (no dye left
under it, 1.188 against 1.025; the colour kept, 53% lost at the rim), both standing physics gaps,
not new; `crash` and `bottles` on the worker are green, and `dyeprobe --worker` reported the
engine never beat steadily, so that half waits. 54n-2c: `macshell -- --core` 218 of 218; the three
hand steps were not taken.

## Found
- **50t-1** (S, bug) `npm run needs -- batch` writes each need's `Run:` line into the script raw
  (`scripts/needs.mjs:32`). Three needs (13-native-3d, 14s-2, 16a-stacks) have a hand step as
  their Run line; 14s-2's unmatched backtick and 16a-stacks' `(16a-stacks-e)` made bash refuse
  the script at line 101, so 12 of 20 needs never ran. The batch should write only Run lines that
  are commands and list the hand steps as comments, and `bash -n` the script before printing it.
- **50t-2** (S, waste) Six needs share `npm run macshell` and the batch runs it six times (about 4 min each)
  for identical output. Group needs by command and run each command once, copying its log.
- **50c-2i** (S, bug) `npm run dyeprobe -- --worker` on the Air: "the engine never beat steadily (waited 45 s,
  longest gap 1.3 s)", then no film.mp4 for its film step, while framecost's worker pages
  (the same `untilRunning`) started inside the 45 s the same night: a 1.3 s gap in `--mode=live`
  kept it from reading steady. Either the live mode stalls the worker or the gap bar is too tight there.
- **50c-2j** (S, check) framecost does not print `untilRunning`'s `waited`, which 50c-2f's need asked for.

## Notes
- **S16**: macshell's five FAILs are the ones 13-vj-software already carries (Send to wall 640x360, the take
  read 0.0 s, the Show menu's lit states, the rate with the copy running 26.4 → 12.7 frames/s).
- **13-native-2f** needs the Air's own notched panel with no external screen.
- **47z-2c**: the 53-16 chain would read more if its checks were joined with `;` rather than `&&`.
