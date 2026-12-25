# 19ak-77b, c, d: each Mac's reds are its own, and the Dawn plate's three say they have no screen

Ships: 19ak-77b, 19ak-77d

Three pieces left over from the read of main's reds on 12-24, in one pull request.

**The standing report, Mac by Mac (19ak-77b).** Deploy 2143 read 42 red, 9 of them "new", each
"green on deploy 2139". Nothing had broken between the two: the Mac shards had changed Macs, and
`scripts/standingreds.mjs` sorted every check as one list, so a red only one Mac has was new at
each swap and gone green at the next. A Mac shard's checks are now sorted against the earlier runs
on the same Mac (the job's `runner_name`, folded by culprit's `macOf`), and two lists carry what
the swap hid: a red with no earlier reading on its Mac among the runs read (neither new nor
standing yet), and a green here that is still red on another Mac at its last run there (not gone
green). The Linux jobs are sorted as one place, as before. Since 12-24 the Mac shards run in the
nightly sweep only (50h-10), so the report also reads the eight sweeps before its forty runs, and
the sweep's `Which merge turned it red` job prints it beside the culprits.

Measured on deploy 2143 (`npm run culprit -- --standing --run 51554912070`): before, 42 red (9
new, 33 standing), 1 gone green; after, 42 red (2 new, 40 standing), 2 gone green, 1 green there
and red on the other Mac. The seven that left "new" are standing reds of one Mac each. The
self-test (`npm run culprit -- --selftest`) goes from 50 lines to 71: the swap case with its
control (the same four runs read as one list call the Mac's own reds new), a Mac's first run, the
Linux case, the printed lines, the job logs sorted into places, and the window of runs read.

The one review of the changed check found seven ways the report could read well and be wrong, and
each is closed with a line that goes red when the fix is taken out. A job log GitHub would not
give was read as a job with nothing red: it is now counted and said under the report's first line
(on deploy 2143's window, 1 log, a failed Mac shard). A job cancelled before its first step has no
log at all and is not a reading (20 of the 21 unreadable logs there were these). With three
places, a check green here was compared with the nearest other Mac only: each other Mac's last
word is now read. A Mac job GitHub had not named was pooled with every other night's unnamed Mac:
it is a place of its own run. The fold of GitHub's own Macs to one machine and the eight nights
are now held through the whole report by a made GitHub, not by the helper alone. The list for a
red with no earlier reading says it may be a new check when no Mac ran it. And the listing read
one page of a hundred runs however old the run asked for: the same report on deploy 2143 read 37
runs, then 33 a few hours later as newer deploys pushed it down the page; it now reads on until
the run has its whole window (44 runs read, the numbers above unchanged).

**The other per-Mac reds, dated (19ak-77d).** From the new report on deploy 2143 over 111 runs
(`--back 110`), each on the Mac that has it:

| Check | Mac | Red since | Last green on that Mac |
|---|---|---|---|
| Lava Lamp's wax goes round | MacBook Pro | deploy 2124 (12-24 03:29Z), 3 runs | deploy 2122 |
| Lava Lamp's wax holds round | MacBook Pro | deploy 2055 (12-22 23:37Z) or before, 12 runs | none read |
| Classic's flow keeps its pace when the step rate halves | Air | deploy 2066 (12-23 05:41Z) or before, 11 runs | none read |
| A grid move keeps the plate moving | Air | deploy 2066 or before, 9 runs | none read |
| A light press is round, not the grid's facets | Air | deploy 2055 or before, 9 runs | none read |
| Each liquid is as thick as it is | Air | deploy 2055 or before, 9 runs | none read |
| The jitter run finds a dropped frame | Air | deploy 2143, new there | deploy 2139 |

No fix is made here. The Lava Lamp pair is left: the owner dropped Lava Lamp from shows on 12-24
and asked that no Mac time go to it. The Air's five are no longer read at all, since the nightly
shards run on the MacBook Pro only: what they are on the show Mac is 19ak-77f below.

**The Dawn plate's three on the MacBook Pro (19ak-77c): a fix on the lead, the reading still
owed.** enginehelper, enginehop and helperfilm ask the helper's engine for draws back to back with
no frame time, no screen behind them. The draw gate (`src/lib/drawGate.ts`, `onceAnImage`) takes
eight gaps within 0.15 ms of a 120 or 240 Hz refresh for a fast screen and then draws once an
image, sixty a second, holding the rest: right for a screen, wrong for a check that reads every
frame it asked for. The three checks now send `&draws=every` (the flag the engine already has for
a caller with no screen), from one place, `scripts/helperdraws.mjs`, and each prints what the gate
made of its draws: the gaps asked, how many came back undrawn, drawn and held, the refresh the
gate read. `npm run rungs` gains the line that shows it without a Mac: asks a 120 and a 240 Hz
refresh apart are each drawn with the flags the checks send, and all but sixty a second are held
with the flags they had (266 lines before, 267 after). In the cloud the asks land about 430 ms
apart, so the gate holds nothing either way and the three are green before and after (enginehop 40
lines, enginehelper 36, helperfilm 8 with 30 of 30 frames): the cloud cannot show the fault. The
before and after on the MacBook Pro is queued and written down in
`docs/plan/needs/19ak-77c-dawn-plate-mbp.md`; until it is read the item stays open.

## Found
- **19ak-77f** (S, open, Claude): the five checks red on the Air only (filmrate, the grid move, the light press, thickness timing, jitter) have no reading on the MacBook Pro since the shards moved there. Read the first nightly sweep that runs the MacBook Pro's shards: its report lists them as red with no earlier reading on its Mac if they are red there. Green there, they were the Air's load and close; red there, each gets its own item.
- **19ak-77g** (S, open, Claude): on the MacBook Pro "The WebGPU smoke" was new at deploy 2143 (green on deploy 2126); not read.
- **19ak-77h** (S, open, Claude): `npm run quick` runs `npm run macshell -- --core` for a change to `scripts/dawnplate-app.ts` and it is red at once in a cloud session, "Swift is installed": it should say the check needs Swift and name the pull request's own job, not count a red.

## Notes
- **19ak-77c** the per-Mac report dates the three on the MacBook Pro, and they did not turn red together: "A desk drives the look on the Dawn plate" red since deploy 2118 (green on 2108), "A film reaches the Dawn plate as surfaces" since 2120 (green on 2118), "Hands and ear reach the Dawn plate, timed" since 2127 (green on 2120). Three deploys, not one merge: that fits a hold that depends on how the asks happen to be spaced, and it fits load; the reading decides. The fix is on the lead, not yet confirmed on that Mac. If the reading refutes it, the lines the checks now print (two clocks, the frames-ahead cap, the refresh read) say where to look next.
- **19ak-77b** the first sweeps that run the MacBook Pro's shards will list its reds as having no earlier reading on its Mac until a second night is read: one reading on a Mac cannot tell a new red from an old one.
