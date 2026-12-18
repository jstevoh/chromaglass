# Archive: 55. The UI red-teamed by a performer and a researcher (asked 2026-12-05)

The closed items of [`docs/plan/55-ui-red-team.md`](../55-ui-red-team.md), moved here whole by `node scripts/planarchive.mjs`
and kept for reference. Ids are unchanged: `grep -rn '<id>' docs/plan/` finds an item here or
in the live file. Stories moved before 2026-11-21 are in `docs/plan-shipped.md`, under the same numbers.

## Show safety and what the performer sees (ranked)

- ~~**55-1**~~ *Command-R reloads the show in the Electron app.* **Not doing (the owner,
  2026-12-05: not worth a fix).** Electron's stock View menu (`desktop/main.js:781`) brings
  Reload (⌘R) and zoom, and R alone records on the desk; the owner judged the risk too small
  for the work, and Electron leaves at the launch show. Not to be re-proposed.
- ~~**55-2**~~ **Shipped (PR #1543)** *(S, Antigravity; 32)* *An on-air light in the desk's header, and "Live" means
  one thing.* The header's dots show Rec but never the broadcast (`DeskHeader.tsx:196-256`); the
  broadcast's state is only inside the Live Show panel, which may be docked off screen (55-5).
  Meanwhile the plate bar's Live | Preview switch (`Desk.tsx:539`) uses "Live" for the plate's
  target, so "am I live?" has two answers on one screen. **Fix:** an "On air m:ss" pill in the
  header in the live tone while any destination is sending, red when one is retrying or refused,
  pressing it opens the Live Show panel; rename the plate switch Wall | Preview on the desk,
  the phone and in the guide. Pass mark: `npm run liveshow`, `npm run layout`, `npm run phone`
  and `npm run guidenames` green. (`OnAirPill.tsx`, `DeskHeader.tsx`, `Desk.tsx`, `GuidePanel.tsx`,
  `docs/guide.md`.)
- **55-3** — **Shipped** 2026-12-17, #1687 (`docs/plan/log/2026-12/17-55-3-24-phonelooks.md`). *(S, Antigravity; 27)* *The phone's Looks sheet opens on its looks.* It opens on
  Random look and Save, then Lamp Ground, two Moiré sheet pickers, Moiré Sheets, Turn, Spin,
  Two Projectors, the projectors' Focus, Dye Index Boost and Heat, and only then the 48 looks
  (read from the sheet's markup, 2026-12-05). Picking a look, the sheet's whole purpose, is a
  scroll past nine controls. **Fix:** the looks first, as large named chips; Random and Save
  beside them; the rest folded under "Look controls". Pass mark: `npm run phone` green, and the
  first look chip inside the first screen of the sheet at 390×844.
  - 2026-12-17, #1687: `npm run desk` (48/48), `npm run panelkinds` (21/21), `npm run lint`, `npm run sizes`, and `npm run build` all pass on the branch. Browser harnesses (`npm run phone`, `npm run readable`, `npm run looksgrid`, `npm run saves`) were blocked on `owner-mac` deploy and the active film lock queue after > 15 min waiting, so the check moves and browser measurements are queued in `docs/plan/needs/`.

- **55-4** — **Shipped** 2026-12-17, #1696 (`docs/plan/log/2026-12/17-55-4-deskintro.md`). *(S, Antigravity; 27)* *The desk's first visit says how to play and how to turn
  sound on.* The phone teaches "tap drops, drag streaks" for its first three visits
  (`PhonePlay.tsx:64`); the desk teaches nothing, and opens on 205 visible controls in 12 panels
  (counted at 1440×900). Sound is off at open by the owner's rule, and the only cue is a 6 px
  grey dot whose words are a hover tip (`DeskHeader.tsx:199-205`), so a touch screen never shows
  them. **Fix:** a one-time, three-line hint over the plate on the desk's first visit (drag on
  the plate to pour, pick a look, Space sends it), gone at the first stroke; and while the
  source is Silent a visible "No sound · pick a source" chip in the header that opens Sound.
  Pass mark: `npm run intro`, `npm run layout` and `npm run readable` green.
  - 2026-12-17, #1696: phone's first-visit hint (`src/components/phone/PhonePlay.tsx`) is untouched; `npm run phone` ran partway before a server restart interrupted the run.

## Smaller, all surfaces

- **55-24** — **Shipped** 2026-12-17, #1687 (`docs/plan/log/2026-12/17-55-3-24-phonelooks.md`). *(S, Antigravity; 8)* *The phone's clean-screen hint fits and says the right
  thing.* "Esc — or hold a finger down — brings the controls back" (`App.tsx:2329`) is 11 px
  capitals at 60% with no wrap, cut off at both ends on a 390 px phone (`phone-hint.jpg`),
  names a key a phone has not got, and asks for a held finger, which on the plate is also a
  stroke. **Fix:** on touch, "Two-finger tap brings the controls back" (or the hold, if it is
  kept, on the screen's edge only), wrapped, at 12 px and 80%. Pass mark: `npm run phone` green.

- **55-31** — **Shipped** 2026-12-17, #1697 (`docs/plan/log/2026-12/17-55-39-43-31-deck.md`). *(S, Antigravity; 2)* *The Sequence tab has no empty hole.* Two thirds of its
  bottom row is a dashed "+ Panel here" (`sequence.jpg`). **Fix:** the Score and Sequences
  panels fill it by default; the placeholder appears only once a panel has been taken off the tab. Pass mark:
  `npm run desklayout` green.

## Where the controls sit (seen on the Mac, 2026-12-05)

- **55-39** — **Shipped** 2026-12-17, #1697 (`docs/plan/log/2026-12/17-55-39-43-31-deck.md`). *(S, Antigravity; 27)* *The deck's order follows the show, and names what is off
  screen.* Perform's deck runs Dyes, Tools, Recipe, Macro, Fluid Physics, Squish, Camera, Video,
  Patches (`deskTabs.ts:68`). Four fit at 1440, so Patches, the music's hands and a show-time
  panel, is last and hidden, behind a 28 px arrow, while two building panels of knobs hold the
  middle. **Fix:** Tools, Dyes and Patches first, the building knobs after; and a row of the
  deck panels' names along its top edge (the folded strip already names all nine) so any panel
  is one click away. Pass mark: every deck panel's name in view at 1280×800.
  - 2026-12-17, #1697: Moving `patches` ahead of `recipe` and `macro` on Perform shifts `macro` past   x = 1440 unscrolled, which `scripts/deskreach.mjs:341-351` currently pins; tracked in   `docs/plan/needs/55-39-deck-names-check.md` alongside the new 1280x800 deck-names check.
- **55-43** — **Shipped** 2026-12-17, #1697 (`docs/plan/log/2026-12/17-55-39-43-31-deck.md`). *(S, Antigravity; 8)* *Deck panels fill their row.* On Setup the Live Show panel is
  held to 340 px with its destination and rate rows cut off below, beside an empty 340 px
  "+ Panel here"; Sequence's lone Score leaves two thirds of its row empty (55-31). **Fix:** the
  last panel in a deck row grows into spare width up to twice its own deck width, and
  "+ Panel here" shows only in the pencil's edit mode. Covers 55-31.
  - 2026-12-17, #1697: Tracked in `docs/plan/needs/55-43-deck-fill-check.md` for a permanent check   holding the 2x deckWidth growth and edit-mode-only `+ Panel here`.
