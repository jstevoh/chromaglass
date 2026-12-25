# 55-20: after a long GPU loss the screen talks to a performer

Ships: 55-20

A GPU that stays gone through the whole ladder (eight asks, about two minutes) used to drop the plate to the first-run page: "ChromaGlass needs WebGPU… runs in Chrome or Edge", with "Be the laptop's remote" offered on the laptop itself. That page is written for someone opening the app for the first time, and it reached a performer in the middle of a show. And the report button's chip said "The plate stopped — save a report?" over a plate that had come back and was moving.

**The page.** `NeedsWebGpu.tsx` now asks the crash log whether this load ever drew a frame (`crashLog.beats() > 0`, read once when the page mounts). If it did, the page is the mid-show one (`gpu-stopped`): "The GPU stopped", one line of what happened, "Try again first: it keeps your place in the show. If that does not bring the picture back, reload. Your set and saved looks are kept either way", and two buttons, **Try again** (the engine's own retry, which starts the ladder over) and **Reload**. A load that never drew still gets the first-run page, unchanged. The phone gets the same page from the same component; both buttons are 44 px tall under a finger.

**The words.** `crashLog.cameBackAfter(fatal)` says whether a comeback (a new device after a loss, or the heartbeat's "frames resumed") follows that fatal on this load with no later fatal after it. When it does, the chip, the button's label and the sheet's first line say "The plate stopped, then recovered". A stop on the load before is never called recovered: that load is over, and the reload is not a comeback.

**Measured** (`scripts/crash.mjs`, built from this branch, in a cloud session):

| Run | Before | After |
|---|---|---|
| `node scripts/crash.mjs` (no WebGPU) | 20 of 22 | 29 of 31 |
| `node scripts/crash.mjs --worker` (no WebGPU) | not run | 29 of 31 |
| Sections 6 and 7 alone, software WebGPU that presents | not there | 13 of 13, two painted-frame lines skipped by name |

The two red lines are the same two before and after and are not this change's (under Found). On software WebGPU the ladder read `2 4 8 16 30 30 30`, the mid-show page came up with neither first-run part, Try again took it away with a new device and the loop turning, and the button then read "The plate stopped, then recovered — save a report". On a 360-wide phone the recovered chip sat at x 38 to 344, and the page's buttons at y 437 to 481 (44 px), each taking the tap; Reload gave a new load with the loop turning.

One check-skeptic pass on the new lines found seven ways they could pass or fail wrongly; all seven are fixed in the lines as merged. The ones that mattered most: the ladder line read merged log lines as one "30", so a ladder cut to six tries passed (it now counts repeats and asks for all three); the first-run line could only skip, never fail; "the plate draws again" counted turns of the loop, which rise before a frame is drawn, so the painted frame is now its own line, required on a Mac and skipped by name where the bench's report carries no picture.

What the cloud could not read is in `docs/plan/needs/55-20-crash-mac.md`: the whole check in one run on a plate that draws, the two painted-frame lines, and sections 6 and 7 with the engine in its worker.

## Found

- **55-20a** (S, open): "Rebuilding the plate…" is still a developer's caption. While the ladder runs, and for two more minutes after a Try again with the GPU still gone, the performer sees the old caption and no count of how long is left. The mid-show page could come back at once on a retry that fails its first ask, or the caption could say "trying again, about two minutes". [S]
- **55-20b** (S, open): A first load whose GPU request times out (10 s, `src/gpu/device.ts`) gets the first-run page with no ladder. A performer who reloads onto a GPU that is still coming back is told about browsers. The stored crash log knows the load before drew; the page could use that. [S]
- **55-20c** (S, open): `isComeback` takes any `recovery`-source line, and `standBy()` (`engine/start.ts`) writes two of them ("the stand-by card on…", "…off: the plate held"). Both follow a new device today, so the words are not wrong, but a stand-by line written at any other time would turn the chip to "recovered". A level or a tag on the real comeback line would close it; no check covers it. [S]
- **55-20d** (S, open): `crash.beats()` and `chromaglassDebug().webgpu.frames` both count turns of the loop, not presented frames (`engine/frame/loop.ts` raises both before the canvas test, the solver and the present). Any check that reads either as "the plate draws" passes on a plate that is black. `crash.mjs`'s own `drawing` (thirty beats in twenty seconds) is one. [M, checks]
- **55-20e** (S, open): `crash.mjs` reads two lines red, not skipped, with no WebGPU at all: "a line said where the engine runs… lands in the page's log, with the engine's snapshot" (the snapshot's engine is "none") and "it names the engine's GPU, wherever the engine runs" (null). Before and after this change alike. On the Mac they have an engine and pass; in a cloud session they are a standing red that a reader has to know to ignore. They want a skip with the reason, as their neighbours have. [S, checks]
- **55-20f** (S, open): `crash.mjs` cannot run whole on software WebGPU that presents. A frame takes about three seconds there, the panel-fault lines' 5 s waits and the recovery's 15 s wait time out, and one timeout is uncaught and ends the run. Its `'the plate draws'` gate is also Mac-only, so with `PW_PRESENT=1` a plate that never draws skips the old device-loss sections where the new ones fail by name. [M, checks]
- **55-20g** (S, open): The report has no picture on a slow plate. Its screenshot gets two seconds; at one frame in three seconds it is always null (fourteen reports over 108 s, none with a picture). A report from a machine that is crawling, which is when one is sent, carries no frame. [S]

## Notes

- **55-20**: the item's "`npm run crashlog` (or the crash-triage skill's check) gains the line": there is no `crashlog` script; the lines went into `scripts/crash.mjs` (`npm run crash`), the check `crashLog.ts` and `CrashReportButton.tsx` already map to, and `docs/checks-map.md` now maps `NeedsWebGpu.tsx` to it as well.
- **54r-4**: the recovered wording reads the same `recovery` line the ring's return writes, so a loss that ran long enough to light the button (twenty seconds without a frame, or three losses close together) and was then healed by the ring now says so on the chip. A loss healed sooner writes no fatal and shows no chip, as before.
- **55-20**: Out-of-memory and a failed heal reach the same page through `failGpu`, so they now read "The GPU stopped" mid-show too. True enough for a performer, but the page's one line of cause is the same for all three. [S]
- **55-20**: PR 2131 changes the same chip and label lines of `CrashReportButton.tsx` and adds to `crash.mjs` at the same places; whichever lands second resolves it by hand.
