# The small check faults (19ak-77c, 19ak-81, 19ak-82, 55-20d)

Ships: 19ak-77c, 19ak-81, 19ak-82, 55-20d

Four small faults in the checks: one self-test that failed with a message naming the wrong thing,
two checks that could pass on a fault, and one Mac reading that was owed.

**19ak-77c, the MacBook Pro reading** (4:32 to 5:18 AM PT on 12-25, 120 Hz, display awake, one
check at a time, one reading of each). The "before" is `c121a10`, the printed lines alone; the
"after" is `11ed355`, with `draws=every`. PR 2202 is merged (`b1d13bd`) and live on Latest.

| check | before | after |
|---|---|---|
| `enginehop` | 40 ok (`earBands` held 1 draw of 16) | 40 ok |
| `enginehelper` | 34 ok, 2 FAIL (control 1.53 levels over a 0.5 bar, the dish turning 0.0174 rad; "half floats, an import's way" held 1 of 14) | 36 ok |
| `helperfilm` | 7 ok, 1 FAIL (27 of 30 drawn, 3 dropped, the gate held 3) | 8 ok, 30 of 30 |

The gate held no draw in any steady run afterwards. The draws were asked 7 to 10 ms apart at the
median, and the gate's printed refresh stayed 16.67 ms: it held draws offered sooner than its
16.67 ms image, rather than believing the screen ran at 120 Hz. The request file is deleted.

**19ak-81, the reach self-test.** Its two `--diff on main` lines that pick some lab checks fail
when `esbuild` is not installed (no `npm ci`), and printed only the wrong shard list. The self-test
now says `esbuild loads` first. Without `esbuild`: 90 ok, 3 FAIL, the first naming the cause. With
it: 92 ok.

**19ak-82, the phone patch list.** `patchListLines` counted rows and matched each row's text to the
cord its own index named, so one cord drawn twice and another not at all passed. It now asks that
every row is a different cord. On a made sheet with one cord drawn twice the old lines read ok and
the new ones FAIL (18 rows of 17 different cords).

**55-20d, a black plate read as drawing.** The stage now counts `paintedFrames`, the frames whose
painter drew the plate, beside `frames`, which counts submits. `crash.mjs`'s "the plate draws" and
the Mac app's "the plate draws" line before the stream and the take read the new count.
`npm run devicecalls` drives a painted frame, a declined one and one with no painter, and reads
frames/painted 1/1, 1/0, 1/0; with the guard taken out the line fails (1/1, 1/1, 1/1). In the
running app on software WebGPU: 4 frames, 4 painted.

## Notes

- **55-20d** the gap's wording had one half wrong: the engine's loop raises `crash.beats()` before
  the canvas test, but not `webgpu.frames`, which the stage raises after its submit. Both still
  counted a black plate, for different reasons. `beats()` is left as it is: the page itself goes by
  it to tell mid-show from first run, which is a question about the loop.
- **19ak-77c** the next full nightly after `b1d13bd` had not run when this was written (it is due
  12:00 AM PT on 12-26); no Mac runner job had run these three on the MacBook Pro since the merge.
  The reading above is the evidence that closes it.
- **19ak-81** is also used by `25-ag-carry-seven.md` for seven harnesses that are in `package.json`
  and in no manifest. That one is not shipped here and wants a new id.
- **55-20d** a painted frame can still be a dark picture (a painter that drew an empty plate). The
  lines that need a lit picture read pixels (`lit plate` in `macshell.mjs` and `desktop.mjs`).
