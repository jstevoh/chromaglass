# Three Antigravity PRs carried as one: Ferro Drop, the show controls, drop dials

Ships: none

The items themselves are shipped by the three entries carried with this one
(`25-29e-ferro-drop-look.md`, `25-55-40-55-10-showcontrols.md`, `25-29f-drop-dials.md`). This entry
is the record of what the carry had to change so that the three could land together, and of what
it found on the way.

**What was wrong.** Thirteen Antigravity pull requests stood open against the feed's limit of ten,
so the feed held every waiting brief. Five merged as they were (#2187 after its check review,
#2198, #2217, #2220, #2223). Three could not: #2224 and #2225 each appended to the same
one-line README paragraphs as the ones that merged, so each went `dirty` as soon as another
merged, and #2216 was red on a pinned check that only this lane may move. #2200 (9h) stays open:
see the note below.

**What changed, beyond the three diffs.**

- `scripts/panel.mjs` pinned Blackout to the header's trailing slot and Send to wall to the
  header's Wall dot (`onWall={p.onSendToWall}`, no `send-to-wall` in `Desk.tsx`). 55-40 and 55-10
  moved both on purpose. The line `both desks put actions on the top bar at all` now reads the new
  places through `scripts/panelShowBar.mjs` (a module beside `panel.mjs`, which stands at its size
  ceiling): Save Look once in the plate bar; Blackout once, inside `plate-show-group`, and not in
  the header; Send to wall once, in `WallPreviewStrip.tsx`, mounted once in the bar behind
  `!live && !!p.dots.wall`; no wall handler handed to the header. Three planted faults each turned
  it red (the gate removed, a second Blackout in a `trailing=` slot, `onWall=` handed back).
- `scripts/layout.mjs` `cluster()` took `desk-tabs` as the right end of the centred switch. Since
  55-40 the `+ Panel` and pencil group (`desk-edit-group`) sits to its right, outside the strip, so
  the gap lines measured into it and folded the header before Record was pressed. It now reads
  `desk-edit-group` when there is one, else `desk-tabs`. No tolerance moved.
- `src/presets.ts` went 81 bytes past the 100 KB limit once Ferro Drop and the other looks of the
  night met. The look moved, byte for byte, into `src/presetsFerro.ts` and is imported back in
  place, as Soap Film already is.
- `25-29e-ferro-drop-look.md` had five bullets the fold does not read; they are rewritten as notes
  on 29e and 8-tabs-b-2 with the same words.

## Found

- **55-40-zoomchip** (S, Antigravity, open) at 1024 wide the zoom chip is wider than the plate, so
  `npm run layout` reads two lines red (`zoomed in on perform at 1024` and `on sequence at 1024`:
  `chip outside the plate, 194 px down`). Measured on `main` at `e9e4585` before this carry: chip
  264 to 735 px, plate 303 to 696 px; the carry reads the same boxes, so the chip is 471 px wide
  against a 393 px plate. Which merge widened it was not looked for. Let the chip wrap or drop its
  labels at that width. Pass mark: both lines ok, and the 1280 and 1440 lines still ok.
- **54i-2g-2c** (S, Antigravity, open) `padTypesOk` in `checkRemote` (`scripts/touchtime.mjs`)
  cannot see a wrong type being sent: changing the streak send to `type: 'finger'` stayed
  `all ok`, on `main` before #2187 and after it. Match the types inside the `send(...)` calls only,
  and plant that mutation in `--break`.
- **19ak-83** (S, Claude, open) `dropdye` (#2223) and `carryskip` (#2220) are in `package.json`
  but not in `scripts/checks.json`, so nothing runs them on `main`. Register the two (and
  `thickwalls` when 9h lands) and add their rows to `docs/checks-map.md` (19ak-81 lists last night's seven in the same state).
- **19ak-84** (S, Claude, done here) `src/lib/README.md` carried its Fluid physics paragraph twice
  since #2091 (two copies of one 17 KB line, each with additions the other lacked), and #2208
  took the file to 102,440 bytes, 40 over the 100 KB limit with no ceiling, so `npm run sizes`
  was red on every pull request that touched it. The two copies are folded into one that keeps
  every word of both (`beadFlow`, `sheetHold` and the `sampleBeadFlow` re-export from the older
  copy; the Faraday cubic and streaming names and the thermal viscosity ratios from the newer):
  102,536 bytes on this branch before, 85,660 after; `npm run readmes` 0 exports unmatched.
  Open: a line in `readmes` that fails on a paragraph heading that appears twice in one README.
- **19ak-85** (S, Claude, landed by #2181) Three merges within the hour each put a check in lab part `lab48`
  (#2222 `bubbleraft` 0.7 min, #2234 `bubblelevel` 3, #2233 `caustics` 2.2); each was under the 18 minute
  line by itself, together they read 18.4, so `npm run checks` went red on main and on every PR's `Measure · logic`.
  `caustics` moves to `lab6` (13 to 15.2 min; `lab48` 18.4 to 16.2). Before: `1 FAIL`; after: `all ok`,
  fullest `lab36` 18. The first try moved both `bubbleraft` and `caustics` to `lab47` (12 min then); twenty
  minutes later #2183 put `guestpad -- --glass` (6 min) in `lab47` on main, and the merge read `lab47 20.9`.
  `lab6` is the part two other open PRs (#2181, #2194) already moved `caustics` to, so the line was the same
  in all three; #2181 landed first, the merge of main took its line with no conflict, and this PR now changes
  no part at all. Open: the line is only read against one PR's
  own manifest, so two PRs that pick the same part still meet on main (it happened twice in one hour here);
  a part's room could be read against open PRs too.

## Notes

- **55-40** the two check moves `docs/plan/needs/55-40-55-10-checks.md` asked for are made here;
  the two new checks it asks for (the 400 px show-group span, the Preview wall strip) are still
  owed and the needs file now lists only those.
- **54i-2g-2** `25-54i-2g-2-touchtime-holes.md` lists the item under both `Ships:` and Found as
  open; it shipped with #2187 (seven planted mutations go red that stayed green before).
- **9h** #2200 is not carried and stays open. By its own numbers it takes two registered plate
  checks red, `npm run spikes` to 4/7 and `npm run fingers -- --owed=far` to 4/7, and it owes
  check moves in `scripts/spikes.mjs` and `scripts/fingers.mjs` that are a judgement, not a
  re-pin: under the full coil field the control below the spike onset grows rim fingers (5 where
  the line asks none) and the dome and lit-foot counts change. Its `thickwalls`, `ferrolook`,
  `maze`, `domes` and `ferropour` readings were also taken before its last edit
  (`MAZE_UNIFORM` 0.45 to 1). What it waits on is in `docs/plan/needs/9h-spikes-fingers-checks.md`.
- **9d** #2199 is closed unmerged; its branch `antigravity/feed-9d-ferrofaults` keeps the draft
  (the tighter labyrinth wall, the light-table filter, the meniscus roll-off, and the draft
  harness `scripts/ferrofaults.mjs`). It was stopped at its time limit with `npm run spikes` at
  5/7 and `npm run fingers` at 4/5, and its faults need a real GPU to judge. Start the next try
  from that branch.
- **34a-9f** #2195 is closed unmerged; its branch `antigravity/feed-34a-9f-lavasaw` keeps the
  cubic B-spline capillary kernel, `CAP_REACH` 64 and the draft `scripts/lavasaw.mjs`. Its own
  body says not to merge it as it stands, and Lava Lamp is on hold (the owner, 2026-12-24).
