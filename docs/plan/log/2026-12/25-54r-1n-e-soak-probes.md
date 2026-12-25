# 54r-1n-e: a heap or a vmmap on the app no longer fails the soak that ran it

Ships: 54r-1n-e

macOS's `heap` and `vmmap` stop the process they read while they read it, and on WebContent that is
three to six seconds with no frame drawn. On the 3 h native soak of 2026-12-23 the probes run by hand
to chase the leak landed in minutes 75, 90 and 178, and the soak read each one as a minute short of
frames and a gap in the picture over 2 s, so a run the app had passed came out FAIL
(`docs/plan/log/2026-12/23-mbp-readings.md`). The rule since has been "never probe a soak meant to
pass", which costs a second three-hour run every time memory needs a closer look. Native soak is the
gate for the 12-30 cut.

The change: the soak now sees the probe. Once a second it reads the process list (`ps`, async, so the
stream listener is never held) and looks for a memory tool (`heap`, `vmmap`, `leaks`, `stringdups`,
`malloc_history`) aimed at a process that draws: the app, a process under it, or a WebKit page or
GPU process that started after the soak did. The stretch between the last look that saw none and the first look that saw none
again is the probe's hold. Minute rows and the page's rows are stamped with it (`probe: { seconds,
longest, tools }`), the soak prints the minute it saw one, and `probes.json` lists every hold with
the minutes, page rows and gaps it touched. The verdict then judges only the time outside a hold:

- frames in a minute: the bar of 90% is taken of the seconds no probe held, not of 60;
- the gap in the picture: a gap over 2 s that ended inside a hold, or within its own length of one,
  is set aside, and the mark names how many;
- the plate's pace: the same 90% of the un-held seconds;
- show mode's stall: the page now says when its longest stall was measured (`stallAt`), and only the
  part of that stall's own stretch a probe held is taken off before the 2 s bar. A stall elsewhere in
  a probed minute stands whole.

A new mark, "probes on the app held no more than 5% of the judged minutes, and no one hold was over
20 s", fails a soak that was probed so much that the rest says little, or that one tool held long
enough to cover a freeze (the warm-up and the time after the last minute included), and says in its
why how many looks at the process list could not be read. The memory mark is not touched. The soak had no help to ask for (`--help` was not looked for, so on a Mac it took the lock and
began the soak); `npm run nativesoak -- --help` now prints the header of `scripts/nativesoak.mjs` and
starts nothing, on any machine, and the header says all of this and what it costs.

`npm run nativesoakprobe` (new, logic shard, 108 checks, about six seconds) runs the sums on made soaks
with known answers. Before: a made 180-minute soak with 8, 7 and 9 s lost at minutes 75, 90 and 178
fails frames, gap and stall. After, with a probe seen over each: all pass, three minutes stamped, and
the same soak with no probe seen still fails all three. The controls that must stay FAIL: a 30 s
freeze with a 4 s probe inside it, a pause in a minute no probe touched, a pause after the probe in
the same minute, a longer probe elsewhere in the stalled minute, 20 s lost under a 12 s probe, a page
row that writes its own allowance, a row with no `stallAt` or one outside its minute. It also starts
stand-in processes named `heap`, `vmmap` and `leaks` and finds them in a real `ps` (and not `heapq`,
or a `heap` aimed at another process), runs `--help` for real, and reads the soak's source for the
rest of the wiring, since
`nativesoak.mjs` runs on import and only a Mac can run it. `npm run nativesoakpage` is 42 ok before
and after.

The first version allowed a minute's stall up to the bar plus the longest hold anywhere in that
minute. The test's own control caught it: a real 8 s stall in a minute with a 6 s probe elsewhere
passed. The stall is now placed by its own time, as above.

The one review pass (check-skeptic) broke the module eight ways and the test went red each time, then
found five places the allowance was wider than a probe's pause. Each is closed here, with a made
case that fails without the fix:

- the 5% cap bounded the total, not one hold, so a single `heap` left alive for 510 s of 180 minutes
  (4.7%) set a whole freeze aside. Now no one hold may pass 20 s (`PROBE_MAX_HOLD`; two probes back
  to back are one hold): 20 s passes, 20.1 s fails;
- a hold in the warm-up or after the last minute escaped the cap, because the cap counted judged
  minutes only. The 20 s bar is read over the whole run: a 40 s probe in the warm-up fails;
- a span opened at the last clean look however old it was, so when `ps` was slow or blind for 41 s
  the hold reached back over time nobody had looked at. A clean look more than 3 s away
  (`LOOK_SLACK_MS`) no longer bounds a span;
- a probe on a process that draws nothing excused the page: the `caffeinate` the app runs under, and
  WebKit's Networking process. Neither is a target now;
- any word of the command line could be the target, so `heap 90 -addresses WebKit` (somebody else's
  pid, our name as a flag's value) counted. When the line holds a pid, only pids are judged.

Nine more breaks of those fixes, run by hand after, each turned the test red. Left standing from the
review: the page's `stallAt` and `at` fields are checked by reading the source, not by running the
page, and a wrong one can only fail a soak that should pass.

No desk, panel or phone surface: scripts only.

## Found

- **54r-1n-e** (S, Claude, shipped here) the soak marks the minutes a memory probe ran and judges
  frames, the gap, the plate's pace and the stall on the time outside it. The MacBook Pro's reading
  is in `docs/plan/needs/54r-1n-e-mbp.md`.
- **54r-1n-e2** (S, Claude, open) the 5% cap on probed time, the 20 s cap on one hold and the 3 s
  slack between looks are guesses, and so is the list of tools:
  only `heap` and `vmmap` were seen to pause the page (12-23); `leaks`, `stringdups` and
  `malloc_history` are listed because they suspend their target the same way, not because it was
  measured, and `footprint`, `sample`, `spindump` and a debugger are not listed. The Mac reading
  should time each tool's hold on WebContent, and the list and the caps follow from that. If a real
  `heap` on a large page runs past 20 s as `ps` sees it, the probe mark fails an honest probe and
  the bar moves.
- **54r-1n-e3** (S, Claude, open) what the allowance costs, each a place a real fault could hide
  behind a probe: (a) the hold is the tool's whole lifetime as `ps` saw it, a second or two wider
  than the pause, so a probed minute owes fewer frames than it lost time for; a real loss of up to
  a tenth of the un-held seconds beside a probe is not short on frames (the gap and stall marks
  still catch a pause over 2 s); (b) in show mode there is no stream and no gap mark, so only the
  stall and the plate's pace watch a probed minute; (c) a minute's stall is one number, its
  longest, so a second real stall in a minute whose longest was a probe's is not seen; (d) a probe
  shorter than the one-second look is never seen, and its pause fails the minute as before; (e)
  the sound and picture reads and the reconnect count take no allowance, so a probe that lands on
  one can still fail the soak; (f) the gap's place in time is the arrival of the frame that ended
  it, against a length read from the stream's own timestamps.
- **54r-1n-e4** (S, Claude, open) a probe aimed by pid is matched by pid; one aimed by name is
  matched by name, and only when the line holds no bare number, so `heap ChromaGlassNative
  -someflag 3` is not seen and its pause fails the minute as before (the miss is on the strict
  side). With no number on the line, a flag's value that is one of our names counts as the target.
  By name: an app path with a space in it is cut
  at the space in `ps`'s row, another app's WebKit page or GPU process started during the soak
  counts as ours,
  and a tool run as root (`sudo heap`) is assumed to show in an unprivileged `ps`; the Mac reading
  checks the last. When `ps` cannot be read the looks are counted blind, nothing is excused, and
  the probe mark says so.
- **54r-1n-e5** (S, Claude, open, with 54r-1n-s2) the Metal arm of the soak (PR 2162, merged while
  this was being built) has its own marks: the helper's pace and stall, the wall's frames. They
  take no allowance, so a probe on the helper or the page fails a Metal soak as it failed this
  one; the probe is still seen, stamped on the rows and written to `probes.json`, and the help
  says so. To allow it honestly the app's `plate-minute` answer has to say when the helper's
  longest gap was measured (as the page's `stallAt` does), then `metalPaceMark`, the Metal stall
  and `wallFramesMark` can take `probeHold` of the un-held seconds. Swift and a Mac reading, so
  not in this PR.
- **54r-1n-e6** (S, Claude, open) `minutes.jsonl` is stamped as each minute is written, so a probe
  still running at the minute's turn shows there only up to that second; `probes.json` and
  `report.json` are final. The 12-23 minutes had no frame counts recorded, so the made soaks in the
  test lose 7 to 9 s, a little more than the 3 to 6 s seen, to be clear of the bar either way.

## Notes

- **54r-1n-s** the rule "never `heap` or `vmmap` during a soak meant to pass" in
  `docs/plan/needs/54r-1n-s-mbp.md` stays until the reading in `54r-1n-e-mbp.md` passes on a Mac.
- **54r-1n-s4** the stall bar is still uncalibrated; this PR changes what is subtracted from a
  probed minute's stall, not the 2 s bar.
