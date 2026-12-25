# The wall keeps a second frame in hand, and the laptop's plate comes back at its size

Ships: none

The reading of 13-native-1h-2 on the show Mac left two things on the plate-fed 4K wall: 57.9 frames shown a
second of 60 (13-native-1h-2n), and the laptop's plate at half its pixels for up to 44 seconds after the
wall closes (13-native-1h-2m). The projector was off and the show Mac held by a soak when this was written,
so both are fixed against what that reading already said and against made frames, and the reading on the
wall is a need (`docs/plan/needs/13-native-1h-2n-mbp.md`). Nothing here lowers the picture.

**Where the two frames a second went.** The reading's own numbers name it: in 90 seconds the wall counted
93 repeats and 93 dropped, the same number, with `busyWaits` 0 and 9 ms of GPU in a 16.7 ms refresh. The
wall held one waiting frame. Its refresh asks the helper for a frame (core `PlateClock`, 13-native-1h-2h),
so frames arrive one a refresh, each a little after the refresh that asked. When one arrives after the next
refresh instead of before it, that refresh has nothing to show and repeats (one repeat), and then two frames
arrive inside one refresh and the newer replaces the older in the one slot (one drop). Every late frame
costs a pair, and about one frame a second was late. A made-frame model of the wall's rule gives the same
shape: 90 repeats and 90 drops in 5400 refreshes with one frame a second late.

**What changed for it.** The wall's waiting slot is now a short queue (`native/metal/CGWallQueue.h`, plain
C++ so a cloud check can hold it): two frames deep when the wall's own refresh clocks its producer
(`onRefresh` is set: the plate's own wall and the plate-fed projector), one deep as before for a free-running
producer (the Electron shell), where the newest frame is still the right one. Asks are still one a refresh,
so the queue does not fill by itself: after the first late frame one frame stays in hand, and the next late
frame is covered by it. The same model then gives 1 repeat and 0 drops. The cost is honest and small: from
the first late frame on, the wall shows each frame one refresh (16.7 ms at 60 Hz) later than it did. The
wall also counts what the reading could not tell apart: `skipped` (refreshes the screen's link passed over),
`pauses`, `noDrawable`, `queueHigh` and `queueKeeps`.

**Why the laptop's plate stood at half size.** The governor's ladder for the laptop (at two device pixels:
768 at 2, 512 at 2, 512 at 1, ...) and for the 4K wall (768 at 1, 512 at 1, 512 at 0.75, ...) share no rung
the laptop climbs to. When the stage goes away the engine re-ladders and kept "the rung of the same
spelling"; finding none, it reopened the laptop on its launch rung, 512 at 1 (half the pixels, 663 x 342),
and climbed again. `src/engine/governor.ts` now remembers the rung each ladder was left on and, when a stage
comes or goes, opens the returning ladder there in the same call. A resized stage and a re-laddered laptop
keep the old rule; a fresh renderer forgets.

Checks: `npm run wallqueue` (new; 50 lines: the queue's rule by known answers, the made-frame model before
and after, and that the wall's source uses the rule and the Mac app links it) and `npm run rungsreturn`
(new; 12 lines on the engine's own feed: 6 of the first 9 before the fix, left on 512 at 2 and back on 512
at 1; 12 of 12 after, back on 512 at 2 and held for twenty seconds; each control seen red with its rule
broken).

One review of the two checks found seven ways they could pass on a broken rule, and each is closed: the
wall's source is pinned as whole blocks with its comments stripped and each use counted (a rule left in a
comment, or a second push that skips it, is red), the queue's high-water mark and the pause bound are held
at their edges, and the ladder check now holds the rung the laptop was last left on rather than the first,
a wall of another size met with a rung remembered from a different wall, a first wall met from a rung it
shares, and the stage call's wiring read without its comments. Fourteen faults were then put in by hand,
in the wall's source, the queue's rule, the governor and the stage call, and each turned a line red.

## Found

- **13-native-1h-2n-1** (S): the wall's refresh rate is read once when the wall is made. After a mode change
  to a slower rate the new `skipped` count is worked against the old rate and reads high. Read the rate on
  the mode change (with 13-native-1h-2l, whose need file stays).
- **13-native-1h-2n-2** (S): if the reading still finds missing frames with `skipped` near their count, the
  screen's link itself passes over refreshes. The next experiment is the link's `preferredFrameLatency` at
  2; no knob was added before a reading asks for it.
- **13-native-1h-2n-4** (S): `npm run quick` does not trace a change under `native/` to `npm run wallqueue`,
  so a session that edits the wall's source and trusts `quick` alone never runs the check that pins it. CI's
  Measure runs it in full for `native/`; the reach map should name it too.
- **13-native-1h-2n-3** (S): the one-refresh delay of the second waiting frame is unmeasured against sound.
  At 60 Hz it is 16.7 ms on top of the wall's own latency; read it with the wall's `latencyMsMean` and, if
  the kick reads late on the wall, weigh it in the sound's lead and not by going back to one slot.
- **13-native-1h-2m-1** (S): on made frames the old climb from 512 at 1 back to 512 at 2 takes about 10
  seconds; the show Mac took 24 to 44. The ladder is the cause of the half size, not of all that time.
  After the wall closed the laptop's layer presented 1202 and dropped 1199 frames in 20 seconds, which is
  what two clocks asking (about 120 surfaces a second into a layer showing 60) would read. Not verified:
  it is in the need file as a reading.
- **13-native-1h-2m-2** (S): a launch with the wall already up has no laptop rung to return to, so closing
  that wall opens the laptop on its launch rung and it climbs as before. A remembered rung across launches
  would be a setting of the Mac, not of the plate; left until the reading says it matters.
- **13-native-1h-2m-3** (S): the other direction. A laptop that had climbed above 512 at 1 opens the 4K wall
  on the wall ladder's opening rung, 512 at 0.75 (2880 x 1620 drawn up to the wall), and on made frames
  reaches 512 at 1 (3840 x 2160) about 30 seconds later. With this change a wall attached again opens at
  once where it was left. Unread on the wall; in the need file. If the first 30 seconds show, open a
  plate-fed wall one rung higher when the laptop was holding its top rung.

## Notes

- **13-native-1h-2n**: the cause is read from the first reading's own counts and reproduced on made frames;
  the fix is in and held by a cloud check, and the wall reading is `docs/plan/needs/13-native-1h-2n-mbp.md`.
  The edited Objective-C++ wall was first compiled by CI's Mac jobs, not by hand.
- **13-native-1h-2m**: fixed in the engine and held by `npm run rungsreturn`; its reading on the show Mac is
  step 3 of the same need file.
- **13-native-1h-2l**: unchanged, its need file stays; the same sitting can read it.
- **13-native-1h-2m**: a trap for governor checks, met while writing its check. `QualityGovernor.failRung` marks the rung failed for good and
  `carry` takes failed grids onto every later ladder, so a control that makes the plate fall with it cannot
  tell one re-ladder rule from another (it passed with the rule broken). The new check falls by the
  governor's ordinary rule, a drawing too dear for the refresh.
