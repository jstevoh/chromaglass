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

## Show safety and what the performer sees (ranked)

- **55-5** — **Shipped** 2026-12-18, #1735 (`docs/plan/log/2026-12/18-55-36-5-plate.md`). *(S, Antigravity; 18)* *A docked panel lands where it can be seen.* Docking the
  Live Show from the panel browser at 1440×900 put it at x 2955, y 646: two screens to the
  right of the window and below its foot, with only the status bar's "13 panels" to say it
  arrived. **Fix:** a newly docked panel scrolls into view and flashes its title once; if the
  deck is full, it docks as the first panel of the visible row. Pass mark: `npm run desklayout`
  and `npm run panel` green, with a line reading the new panel's box inside the viewport.
  - 2026-12-18, #1735: permanent check line owed in `docs/plan/needs/55-5-dock-in-view-check.md` (measured via scratch script on this branch).
  - 2026-12-18, #1742: the check it was owed is written (`npm run layout`).
- **55-11** — **Shipped** 2026-12-17, #1695 (`docs/plan/log/2026-12/17-55-11-38-cues.md`). *(M, Antigravity; 13.5)* *Cue chips say their names and are hard to fire by
  slip.* The Cues panel draws the set as 48 unlabelled 40 px circles; the name is a hover tip
  (`DeskPanels.tsx:255-300`), so a touch laptop or an iPad never shows it, and dark looks are
  told apart by a few dark pixels. A double-click sends the look at once, and a hover-revealed
  "remove from the set" × sits on each chip's corner, inside the same hand movement as a click.
  **Fix:** the name under each chip at 12 px (or a list view the panel remembers); the × only
  in the set's edit mode; double-click to send kept, but with the chip's ring filling over the
  fade so a mis-send is seen and Back undoes it. Pass mark: `npm run desk`, `npm run readable`,
  `npm run switches` green.
  - 2026-12-17, #1695: `PhoneStage` already uses 12 px `labelled` `LookChip`s and the `phone-revert` Back tile, and now shares `fadeLookId` ring progress too.
  - 2026-12-18, #1737: the check it was owed is now written (readable, layout, qa); fade-ring line still open.

- **55-12** — **Shipped** 2026-12-18, #1733 (`docs/plan/log/2026-12/18-55-12-sheets.md`). *(M, Antigravity; 13.5)* *Changing a setting leaves the plate in view.* The
  phone's sheets cover about two thirds of the plate with no half-height stop (screenshots
  `phone-looks.jpg`, `phone-sound.jpg`), and the desk's Settings is a modal that dims and blurs
  the plate (`settings-modal.jpg`). A performer adjusting Sound Drive or a chemistry dial cannot
  see what it does. **Fix:** phone sheets get a half-height stop and open there for sliders;
  the desk's Settings becomes a drawer at the side with no dim and no blur over the plate.
  Pass mark: `npm run phone`, `npm run layout`, `npm run readable` green.
  - 2026-12-18, #1733: `docs/plan/needs/55-12-sheets-check.md` tracks the owed check lines for the phone sheet half-height stop / handle toggle (`scripts/phone.mjs`) and the desk Settings drawer's clear, unblurred plate (`scripts/layout.mjs`). `npm run readable` failed on `main` (`7c3aa19e`) before any edits with `locator.waitFor: Timeout 60000ms exceeded` waiting for `perform-desk` inside `reset()` at `scripts/readable.mjs:362:58`.
  - 2026-12-19, #1752: the check it was owed is written (phone, layout); `docs/plan/needs/55-12-sheets-check.md` removed.
- **55-14** — **Shipped** 2026-12-18, #1725 (`docs/plan/log/2026-12/18-55-14-soundnames.md`). *(S, Antigravity; 12)* *One name for one thing, the rest of it.* The desk's sound
  sources are Silent, Microphone, Another tab, DAW, Your file, The plate and A band in a box,
  in capitals (`SoundPanel.tsx:40-55`); the phone's are Silent, Microphone, A band in a box,
  The shelf, Your file and a "Light show" tile that starts the automatic show
  (`PhoneStage.tsx:1137-1210`). "Light show" also names a look group and a picture style. The
  phone's Sound sheet has an "Open Sound" button inside Sound (the Score's empty text, reused).
  **Fix:** the same sources with the same names and icons on both, in sentence case; the auto
  show named "Auto show" and moved to Motion; the Score's empty text on the phone says what to
  press there. Pass mark: `npm run phone`, `npm run guidenames`, `npm run panel` green.
  - 2026-12-18, #1725: `npm run phone` (`414/414 passed`, 1 GPU-only Press lift check skipped without `PHONE_GPU=1`), `npm run guidenames` (`all passed`), `npm run panel` (`275/275 checks passed`), `npm run states` (`131 buttons drawn by a state found (floor 100), 131 say it`), `npm run readmes` (`0 exports its README does not match`), `npm run lint` (`exit 0`), and `npm run sizes` (`ok 2093 text files...`) all pass on the branch. `npm run quick -- --measure` was canceled at the time limit before `readable`/`layout`/`switches` ran locally.
- **55-15** — **Shipped** 2026-12-18, #1729 (`docs/plan/log/2026-12/18-55-15-41-uikit.md`). *(S, Antigravity; 12)* *Status that reads at a glance in the dark.* Sound,
  Video, Wall and MIDI are 6 px dots (`ui/index.tsx` StatusDot, h-1.5) over 11 px words, lit by
  colour alone. A spot that small falls below the size where hue is reliably told in a glance
  (small-field tritanopia), and the same dots are buttons that open modals or, in Preview, send
  the wall. **Fix:** pills that carry their state in words and shape ("Mic" with a level bar,
  "Wall on", the MIDI board's name, "No sound" in the attention tone), at least 12 px and 24 px
  tall. Pass mark: `npm run layout`, `npm run readable` green.
  - 2026-12-18, #1729: `npm run layout` (`86/86 layout checks passed` on `origin/main` `5027c205`) and `npm run readable` could not complete on the branch because `owner-mac` deploys held `maclock` past 15 minutes (`50266826680` and the following deploy); queued in `docs/plan/needs/55-15-status-pills-check.md` alongside the new check line for `StatusDot` pill height, font size, and state shape.
  - 2026-12-18, #1729: (landed by Claude, 2026-12-18): new layout lines, cloud green. At 1440×900 the header's pills read 24 px with 12 px words, no 6 px dot, and dashed while off (dot-video, dot-wall, dot-midi); the no-sound chip is left out of that line until 55-15b moves `DeskHeader.tsx` onto `StatusDot`. In the 1280 folded Status list, No sound reads a 24 px pill with 12 px words in the warn tone with its glyph and a solid outline.

## Smaller, all surfaces

- **55-26** — **Shipped** 2026-12-18, #1729 (`docs/plan/log/2026-12/18-55-26-pinchips.md`). *(S, Antigravity; 8)* *Settings' Ri / Re chips say what they are.* Each setting
  in the Settings sheet has two 22 px chips, "Ri" and "Re" (pin to Rides, pin to Recipe;
  `settings/controls.tsx:66`), explained only by a hover tip. **Fix:** a pin icon with a small
  menu (Rides, Recipe) or the full words. Pass mark: `npm run panel`, `npm run readable` green.
  - 2026-12-18, #1729: `scripts/qa.mjs:1409-1439` (`pin-perform-buoyancy` clicked without opening `pin-menu-buoyancy`, and reading `aria-pressed`) and `scripts/switches.mjs:112,119` (`minControls.desk: 150`, `minFlipped.desk: 150` which relied on the ~180 inline `Ri`/`Re` `aria-pressed` chips) now need moving by Claude; recorded in `docs/plan/needs/55-26-pinchips-checks.md`.
  - 2026-12-18, #1729: (landed by Claude, 2026-12-18): the checks moved here. `scripts/qa.mjs`'s pin walk opens `pin-menu-buoyancy`, clicks `pin-perform-buoyancy`, reads `aria-checked` and the button's "Rides" label, and closes with Escape; "comes off again" opens the menu first (Mac only, `node --check` here). `scripts/switches.mjs`'s `minFlipped.desk` 150 → 50: main read 763 desk controls and flipped 499 before, this branch reads 333 and flips 68 (the chips were most of both); `npm run switches` 264/264 on the branch at 50. `minControls.desk` stays 150 (333). Left for a Mac: `npm run readable` and the qa pin lines (`docs/plan/needs/55-26-pinchips-checks.md`).
  - 2026-12-18, #1729: the switches walk no longer reaches the pin menu's two items, so their on against off contrast is not measured; qa.mjs only checks they work.
  - 2026-12-18, #1729: qa.mjs sat at its size ceiling (123,640 bytes); the pin walk went in at 124,856 and `npm run sizes` failed. The walk moved to qaDesk.mjs (`pinToRides`, `unpinRides`) with the rides read the step made three times (`ridesShown`): qa.mjs now 123,301.

## Where the controls sit (seen on the Mac, 2026-12-05)

- **55-36** — **Shipped** 2026-12-18, #1735 (`docs/plan/log/2026-12/18-55-36-5-plate.md`). *(S, Antigravity; 27)* *The plate and its bar stay put when the tab changes.* At
  1440×833 the plate's left edge sits at 288, 288 and 358 px on Perform, Sequence and Setup, and
  its right edge at 1111, 1020 and 1111; Save jumps from x 1080 to 989 and Record from 664 to 572.
  Each side column takes the width of its widest panel (`Desk.tsx:68-69`; Songs asks 420,
  `deskLayout.ts:135`; Sound in 340, `deskLayout.ts:158`), so each tab draws a different frame
  and the hand that learnt where Live and Save are misses after a tab change. **Fix:** one left
  and one right width for a window size, the same on every tab (the widest a default tab
  needs, capped as now at 28%), panels fitting the column. Pass mark: the plate's box and the
  Save button's box read the same to the pixel on all three tabs at 1440×900 and 1280×800.
  - 2026-12-18, #1735: permanent check line owed in `docs/plan/needs/55-36-plate-box-check.md` (measured via scratch script on this branch).
  - 2026-12-18, #1742: the check it was owed is written (`npm run layout`).
- **55-37** — **Shipped** 2026-12-17, #1711 (`docs/plan/log/2026-12/17-55-37-45-midi.md`). *(S, Antigravity; 27)* *The controller readout never sits on a panel.* It is fixed
  at the bottom left above everything (`MidiActivity.tsx:100`, `fixed bottom-10 left-4 z-20`),
  so on Perform its "Controller · Nothing yet…" line sat over Dyes'
  Palette row and its "Palette from a picture or video…" button, text over text that neither
  reads; on Setup it sits under a Controller panel of the same name. **Fix:** the last message
  goes in the footer beside the sound readout, the list in the MIDI panel, and nothing shows
  until something has come in. Pass mark: no other element under its box on any default tab at
  1440×900 and 1280×800.
  - 2026-12-17, #1711: `src/components/desk/deskProps.ts` adds optional `midiActivity?: boolean` on `DeskProps['status']`, `src/components/desk/README.md` notes the `MidiActivity` sibling import, and `scripts/qa.mjs:1876-1895` still asserts the removed floating `midi-activity` overlay (move tracked in `docs/plan/needs/55-37-midi-readout-check.md`).
  - 2026-12-18, #1737: the check it was owed is now written (layout and qa).
- **55-38** — **Shipped** 2026-12-17, #1695 (`docs/plan/log/2026-12/17-55-11-38-cues.md`). *(S, Antigravity; 27)* *The Cues panel gives the running order the height.* On Perform at
  1440×833 the cue list shows 2 of its 44 rows: "Your saved looks" opens by default
  (`DeskPanels.tsx:171`, `useState(true)`, up to 22vh) and takes the rest of the column above
  Fade and Go. The set is what a performer reads in the dark; the library is for building.
  **Fix:** saved looks folded by default where Cues sits in a side column, the choice
  remembered. Pass mark: at least six cue rows in view at 1440×833 with saved looks present.
  - 2026-12-17, #1695: `npm run readable`, `npm run switches`, `npm run phone`, and the live `1440×833` browser measurement (`scratch/measure-cues.mjs`) were held behind `owner-mac` deploy `50195763674` past 15 minutes and are queued for CI / Mac follow-up.
  - 2026-12-18, #1737: the check it was owed is now written (saves, layout).

- **55-41** — **Shipped** 2026-12-18, #1729 (`docs/plan/log/2026-12/18-55-15-41-uikit.md`). *(S, Antigravity; 12)* *A panel's header shows its grip and fold until asked for
  more.* Every panel header carries six targets of about 20 px: grip, the … menu, open in a
  window, float, fold and close (`ui/index.tsx:925-980`). Perform's twelve panels make about 70
  of its ~200 visible controls window chrome (55-4 counted 205). **Fix:** grip and fold always;
  the menu, window, float and close on hover and in the pencil's edit mode. Pass mark: the
  first-visit count at 1440×900 falls by at least 40.
  - 2026-12-18, #1729: Removing 4 buttons across 12 panels removes 48 visible controls at rest, which moves `scripts/layout.mjs:331,348,1233,1299,1303` (`panel-mixer-close`, `panel-*-popout`, `panel-*-dock` clicked without hovering the panel or opening `tabs-edit` first); tracked in `docs/plan/needs/55-41-panel-chrome-check.md` along with the `1440x900` first-visit control count check line.
  - 2026-12-18, #1729: (landed by Claude, 2026-12-18): every header click in `scripts/layout.mjs` (close, pop-out, dock and the fold too) now hovers the panel's header first. The fold had to move as well: the header buttons revealing on hover shift the fold left, so a click aimed at its old place from outside landed on close. The count, measured: 9 docked panels on Perform at 1440×900 hide 4 buttons each (menu, pop-out, float, close), 36 in all, not the 48 or "at least 40" guessed above; 0 at rest, 4 on the panel under the pointer, 36 while the tabs are being edited. The line checks four per panel.
- **55-45** — **Shipped** 2026-12-17, #1711 (`docs/plan/log/2026-12/17-55-37-45-midi.md`). *(S, Antigravity; 1)* *One case for labels.* The MIDI panel's factory map buttons
  (APC40 MKII, LAUNCHPAD…) and the "Output" and "Controller" headings are set in spaced capitals
  where every other label is in sentence case. **Fix:** sentence case, the maker's own spelling
  for model names.

## Show safety and what the performer sees (ranked)

- **55-8** — **Shipped** 2026-12-17, #1772 (`docs/plan/log/2026-12/17-55-8-remotenames.md`). *(S, Antigravity; 18)* *The phone remote speaks the phone's words, and Randomise
  stands apart.* The remote (`?remote`) has Draw · Controls · Songs and four tools, while the
  phone layout has Looks · Sound · Motion · Mix · More and ten tools: one person holding a phone
  meets two different instruments. On the remote's thumb row Randomise, Freeze and Blackout are
  three equal buttons side by side (screenshot `remote-row.jpg`): the plate-wiping one is next
  to the one a performer reaches for in a hurry. **Fix:** name the remote's tabs and tools as
  the phone does, add the phone's six missing tools, and put Randomise in the Controls tab with
  Blackout alone and widest on the thumb row. Pass mark: `npm run remotemix`, `npm run phone`
  green. (Making the remote and the phone layout one surface is 55-35, left for later.)
  - 2026-12-17, #1772: the remote's tool list (`remoteTools.ts`), the desks' (`desk/tools.ts`) and the phone's (`PhoneStage.tsx`) are still three lists; `npm run draw` now fails if the remote drifts from the phone, but nothing holds the desks to either.
- **55-13** — **Shipped** 2026-12-18, #1736 (`docs/plan/log/2026-12/18-55-13-labels.md`). *(M, Antigravity; 13.5)* *No label is cut at 1440×900 or 1280×800.* After 49b,
  at 1440×900 the bottle names still cut (Plankto, Alcoho, Silicon, Glyceri, Ferroflu, BZ
  Activat), Recipe's knob names break mid-word (Bubble/s, Saturati/on, Iridesc/ence), values
  are clipped at the foot (Lamp Warmth's 6500 K, Cell Size's 12%) and the Cues title reads
  "Cu…"; at 1280×800 the Bottles panel drops its names altogether, leaving 18 bottle outlines
  told apart only by a small tint (`bottles-1280.jpg`). **Fix:** names wrap at word breaks, two
  lines allowed, before any cut; bottles keep a name at every width (a two-column list when
  narrow). Pass mark: `npm run layout` and 55-13b green.
- **55-13b** — **Shipped** 2026-12-19, #1772 (`docs/plan/log/2026-12/19-clipped-bay-checks.md`). *(S, Claude)* *A check that nothing is cut.* `npm run readable` gains a clipped
  test (scrollWidth past clientWidth, or an ellipsis on a label) over the desk at 1440×900 and
  1280×800 and the phone at 390×844, proved red on today's main.
  - 2026-12-18, #1736: `scripts/readable.mjs` check line for clipped labels at 1440×900, 1280×800, and 390×844 is owed by Claude (`docs/plan/needs/55-13b-clipped-check.md`).
- 2026-12-18, #1736: Unrelated to this PR, `node scripts/readable.mjs` timed out waiting for `perform-desk` inside `reset()` at line 362 during `walkClosed` on `Perform`; `npm run quick` reached 217 checks (`DeskPanels.tsx` serves the app) and stopped at 40 min after 52 checks printed `✓` (`The GPU pass readout, in the app` printed `✗`).
  - 2026-12-18, #1772: `scripts/readable.mjs` check line for clipped labels at 1440×900, 1280×800, and 390×844 is owed by Claude (`docs/plan/needs/55-13b-clipped-check.md`).
- 2026-12-18, #1772: Unrelated to this PR, `node scripts/readable.mjs` timed out waiting for `perform-desk` inside `reset()` at line 362 during `walkClosed` on `Perform`; `npm run quick` reached 217 checks (`DeskPanels.tsx` serves the app) and stopped at 40 min after 52 checks printed `✓` (`The GPU pass readout, in the app` printed `✗`).
  - 2026-12-19, #1772: `readable.mjs` grows past 40 KB (warned, not failed by `npm run sizes`): `measure()` runs inside the page through `page.evaluate`, so its helpers cannot move into a module beside it.

- **55-16** — **Shipped** 2026-12-18, #1764 (`docs/plan/log/2026-12/18-55-16-deskbright.md`). *(S, Antigravity; 12)* *A desk dimmer for a dark room.* The desk runs at full
  brightness: white primary buttons (Save, the Score's Open Sound), bright saturated look chips
  and dye swatches. In a dark room they pull the eye's adaptation away from a dim wall the
  performer is judging, and lighting desks have a screen dimmer for this. **Fix:** a Desk
  brightness setting (100% to 25%, default 100%) that dims the chrome but never the plate,
  reachable from the command palette and a MIDI learn; its own key on the phone. Pass mark:
  `npm run panel`, `npm run desk` green and the setting-auditor agent's rules.
  - 2026-12-18, #1764: Using CSS `filter: brightness(...)` instead of `opacity` preserves contrast ratios for `npm run readable` and avoids background bleed through dark panels; keeping `style.filter` unset at default `1` avoids any pixel shift when the dimmer is untouched, and `RIG_KEYS` keeps look/preset/song changes from overwriting a dark-room screen dimmer. Measured after final edit: `npm run panel` `275/275 checks passed`, `npm run desk` `48/48 checks passed`, `npm run phone` `415/415 passed`, `npm run layout` `86/86 layout checks passed`, `npm run switches` `1128/1128 passed`, `npm run remotemix` `22/22 checks passed`, `npm run desklayout` `72/72 checks passed`, `npm run panelkinds` `21/21 panel-kind checks passed`, `npm run deskmemo` `30/30 checks passed`, `npm run remotedelta` `30/30 checks passed`, `npm run guidenames` `all passed`, `npm run planlog` `planlog: all ok`, and Playwright check `5/5 desk-brightness checks passed` (`desk=none plate=none` at 100%, `desk=brightness(0.5) plate=none` via palette toggle, `desk=brightness(0.25) plate=none` & `stage=brightness(0.25) plate=none` at 25%).
  - 2026-12-18, #1764: Re-carried 2026-12-19 from Antigravity's #1734 onto main, which had rebuilt the remote into sections: the Desk brightness slider now sits under Dimmer in the remote's Mix section. `server/assistant-room-keys.json` gains `deskBrightness` (`node scripts/assistant.mjs --write`), which #1734's `npm run assistant` red asked for. `npm run desk` gains five lines (59/59): a Go and a look fade keep a dimmed desk dim, it is a rig key, not sound-mappable, and MIDI-learnable 25% to 100%; with deskBrightness taken out of RIG_KEYS three go red (56/59). The browser lines stay owed in docs/plan/needs/55-16-desk-brightness-check.md.
  - 2026-12-18, #1764: Merged with main's Stage mode (54i-11, #1768): both settings kept side by side (Stage mode is the dark theme switch, Desk brightness the 25–100% dimmer over it). `server/assistant-room-keys.json` also gains `stageMode`, which #1768 left out (assistant 90 against 91 on main).

## Smaller, all surfaces

- **55-25** — **Shipped** 2026-12-18, #1823 (`docs/plan/log/2026-12/18-55-25-27-header.md`). *(S, Antigravity; 8)* *Blackout's badge does not sit on the tabs.* With
  Blackout on, its "BLACKOUT · B" badge is drawn over the Perform · Sequence · Setup switch
  (`blackout-overlap.jpg`). And Blackout writes the Dimmer to 0%, so the Rides panel reads
  "Dimmer 0%" and the two can be confused. **Fix:** the badge in the plate's own frame; Blackout
  its own state beside the Dimmer, the Dimmer ride showing its value greyed. Pass mark:
  `npm run layout`, `npm run switches` green.
  - 2026-12-18, #1823: the owed rowfade move and the Blackout chip check (`docs/plan/needs/55-25-blackout-check.md`) are done in this PR; the needs file is removed.

- **55-27** — **Shipped** 2026-12-18, #1823 (`docs/plan/log/2026-12/18-55-25-27-header.md`). *(S, Antigravity; 8)* *One look menu in the header, with New kept apart.* The
  header has "Look ▾" and, beside it, the look's name with a different chevron "⌄"; the second
  opens a two-item menu whose first item is "New — an empty plate" (`look-menus.jpg`). **Fix:**
  one menu under the look's name (Looks grid, Save, Save as new), with New at the foot under a
  rule. Pass mark: `npm run desk`, `npm run looksgrid` green.
  - 2026-12-18, #1823: the owed opener moves in `looksgrid`, `qaDesk` and `readable` and the one-look-menu line (`docs/plan/needs/55-27-looksgrid-opener.md`) are done in this PR; the needs file is removed.

## Show safety and what the performer sees (ranked)

- **55-15b** — **Shipped** 2026-12-22, #1971 (`docs/plan/log/2026-12/22-55-15b-sound-pill.md`). (S, open): Pass `audioSource` label ("Mic", "Band", etc.) and live `earView` level from `DeskHeader.tsx` to `StatusDot` (`level`), and align `DeskHeader.tsx`'s `no-sound-chip` with the warn attention tone.
  - 2026-12-22, #1971: `scripts/layout.mjs:337` still filters out `dot-sound` from the 1440×900 pill check with a comment saying to drop that filter once 55-15b ships; left untouched per check rules (`check move owed`).
  - 2026-12-22, #1971: A check asserting `dot-sound`'s live `data-level` bar moves with `earView` volume while sound is on, and that `DeskHeader` does not re-render on audio ticks, is owed.

## Smaller, all surfaces

- **55-24b** — **Shipped** 2026-12-22, #1964 (`docs/plan/log/2026-12/22-ag-notes.md`). (S, open): Update `scripts/phone.mjs:1074-1080` from a 1-finger center hold to a 2-finger tap for exiting clean screen, and assert `clean-hint` fits within 390 px, is wrapped at 12 px and 80%, and reads `"Two-finger tap brings the controls back"`.
  - 2026-12-22, #1964: already shipped by #1706 (`76a242e6a`, 2026-12-18): moved the clean-screen check from `scripts/phone.mjs` into `scripts/phoneClean.mjs` (called at `scripts/phone.mjs:962`), replaced the 1-finger hold with a 2-finger tap (with drag, hold, and 1-finger-tap negatives), and asserts `clean-hint` fits within `390×844` at `>= 12` px and `>= 80 %` opacity and names the two-finger tap; #1706 deleted `docs/plan/needs/55-24-clean-hint-check.md` with `Ships: none`, so `docs/plan/55-ui-red-team.md:134` remained open. (Note: `phoneClean.mjs:68` matches `/two-finger tap/i` and checks `hintFits`, `>= 12` px, `>= 0.795` opacity rather than asserting the exact literal `"Two-finger tap brings the controls back"` or line-wrapping.)

## Where the controls sit (seen on the Mac, 2026-12-05)

- **55-44** — **Shipped** 2026-12-23, #2006 (`docs/plan/log/2026-12/23-desk-checks-55-44-38x-7.md`). *(M, Antigravity; 2)* *A panel keeps its home spot across tabs.* In a tab of the
  owner's own, Bottles sat bottom right in the deck while Perform keeps it top right, and Rides
  came first instead of second; nothing ties a panel to one place. **Fix:** a new tab starts
  from Perform's places, and the edit mode shows a panel's place on Perform as a ghost it snaps
  to.
  - 2026-12-22, #1937: `check move owed:` `scripts/desklayout.mjs:119-121` pins `openPanels(added.tabs[3].layout).length === 0` (`a new tab is empty, last, and named so it is not mistaken for another`); tracked in `docs/plan/needs/55-44-new-tab-desklayout-check.md`. Once moved, flip `addTab` in `src/lib/deskTabs.ts` to clone the live `perform` tab (falling back to `baseLayout('perform')`).
  - 2026-12-22, #1937: `check owed:` add a desk check covering Perform home ghosts in edit mode (click-to-snap) and drag-to-snap to a panel's Perform home spot; also tracked in `docs/plan/needs/55-44-new-tab-desklayout-check.md`.
  - 2026-12-22, #2006: `check move owed:` `scripts/desklayout.mjs:119-121` pins `openPanels(added.tabs[3].layout).length === 0` (`a new tab is empty, last, and named so it is not mistaken for another`); tracked in `docs/plan/needs/55-44-new-tab-desklayout-check.md`. Once moved, flip `addTab` in `src/lib/deskTabs.ts` to clone the live `perform` tab (falling back to `baseLayout('perform')`).
  - 2026-12-22, #2006: `check owed:` add a desk check covering Perform home ghosts in edit mode (click-to-snap) and drag-to-snap to a panel's Perform home spot; also tracked in `docs/plan/needs/55-44-new-tab-desklayout-check.md`.

## Chosen on 2026-12-05, and what is parked

- **55-47** — **Shipped** 2026-12-23, #2034 (`docs/plan/log/2026-12/23-laws-of-ux.md`). (S, Claude): the phone's Motion pads and Track Select under a fingertip's 44 px
  with dead gaps, and the corner report dot drawn over pad 31. Shipped here.

## Show safety and what the performer sees (ranked)

- **55-13c** — **Shipped** 2026-12-24, #2141 (`docs/plan/log/2026-12/24-55-13c-clippedcuts.md`).: real cuts outside 55-13's targets, reported by the new line and not failed (settings label column, patch bay envelope rows, phone pads, phone DAW line): `docs/plan/needs/55-13c-clipped-elsewhere.md`.

## Chosen on 2026-12-05, and what is parked

- **55-47b** — **Shipped** 2026-12-23, #2097 (`docs/plan/log/2026-12/23-laws-of-ux-hits-captions-doherty.md`). (S, ag-ui; beside 55-46): at 1280×800 the desk's 18 bottle chips are 20 px tall,
  under WCAG 2.5.8's 24 px floor. On purpose: `short-desk:min-h-[20px]` in `BottlesBody` keeps
  the last ride above the fold (35c-6a, `rides1280`). Fix: give each chip a 24 px hit area
  that overlaps its neighbour's padding rather than a taller drawn chip, so the fold holds;
  pass mark is `rides1280` green with no bottle under 24 px.

- **55-47c** — **Shipped** 2026-12-23, #2097 (`docs/plan/log/2026-12/23-laws-of-ux-hits-captions-doherty.md`). (M, Claude): a Doherty-threshold check. Every press on the desk and the phone
  should show its acknowledgment (the light, the value, the toast) within 400 ms, and the
  show controls within one frame; nothing measures press-to-visible-change across all of them
  today (`renders` counts commits, not their latency). A check that presses each control and
  times the first frame its drawn state changes, the slow ones named.
  - 2026-12-23, #2097: the Mac reading with the plate running is owed (needs/55-47c-doherty-mac.md); the   cloud figures above are with the software plate.

- **55-47d** — **Shipped** 2026-12-23, #2097 (`docs/plan/log/2026-12/23-laws-of-ux-hits-captions-doherty.md`). (S, ag-ui): the phone pads' captions truncate ("Spla…", "Mag…") at 12 px in a
  40.5 px swatch; a two-line caption or a shorter name per pad, so a performer reads the pad
  without learning its colour first.

## Show safety and what the performer sees (ranked)

- **55-10** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-55-40-55-10-showcontrols.md`). *(M, Antigravity; 16)* *Previewing sees the wall, and sending is a labelled
  button.* In Preview the desk shows the copy being built, and nothing shows what the wall is
  showing; the send itself is a click on the header's 6 px "Wall" dot, which in Live does
  something else (brings the wall window forward; `DeskHeader.tsx:214-221`). Every VJ tool the
  buyers know shows program beside preview and has a labelled Take. Chosen by the owner on
  2026-12-05 ("All three"), which reverses the 2026-10-29 call of no Send to wall on the plate
  bar. **Fix:** in Preview only, a small live thumbnail of the wall above the plate and a
  labelled "Send to wall ⌘⏎" beside it; in Live neither shows. The Wall dot goes back to status
  only. The phone's Preview, where it has one, gets the same button. Pass mark: `npm run desk`
  finds the thumbnail and the button in Preview with a wall up and neither in Live, and ⌘⏎ still
  sends. *(Left open by PR #1543: blocked by `scripts/panel.mjs:1709-1710` asserting `/onWall=\{p\.onSendToWall\}/` and `!/send-to-wall/` in `Desk.tsx` until Claude updates the check; check owed when implemented.)*
  - 2026-12-25, #2332: Check move and new check owed are recorded in `docs/plan/needs/55-40-55-10-checks.md`: `scripts/panel.mjs:1695` still asserts `onWall={p.onSendToWall}` and `!/send-to-wall/`, and the Preview-with-wall thumbnail + `Send to wall ⌘⏎` / status-only `dot-wall` check is owed. `WallPreviewStrip` mirrors `#liquid-canvas` via 2D `drawImage`; verify live thumbnail frames on a real GPU (and alongside the native Mac Metal-backed wall) on the Mac.

## The Mac apps (read in the code; verify on the Mac)

- **55-20** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-55-20-gpu-stopped-page.md`). *(S, Claude; 9)* *After a long GPU loss, the screen talks to a performer.*
  After eight tries (about two minutes, `engine/start.ts:186-193`) the plate falls to the
  first-run "ChromaGlass needs WebGPU… runs in Chrome or Edge" page, which offers "Be the
  laptop's remote" on the laptop itself; the crash chip says "The plate stopped" even when it
  recovered (`CrashReportButton.tsx:83`). **Fix:** a mid-show page ("The GPU stopped. Try again
  or reload; your set is kept") with Try again and Reload, and the chip saying "recovered" when
  it did. `npm run crashlog` (or the crash-triage skill's check) gains the line.
  - 2026-12-25, #2332: the item's "`npm run crashlog` (or the crash-triage skill's check) gains the line": there is no `crashlog` script; the lines went into `scripts/crash.mjs` (`npm run crash`), the check `crashLog.ts` and `CrashReportButton.tsx` already map to, and `docs/checks-map.md` now maps `NeedsWebGpu.tsx` to it as well.
  - 2026-12-25, #2332: Out-of-memory and a failed heal reach the same page through `failGpu`, so they now read "The GPU stopped" mid-show too. True enough for a performer, but the page's one line of cause is the same for all three. [S]
  - 2026-12-25, #2332: PR 2131 changes the same chip and label lines of `CrashReportButton.tsx` and adds to `crash.mjs` at the same places; whichever lands second resolves it by hand.

- **55-20d** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-small-check-faults.md`). (S, open): `crash.beats()` and `chromaglassDebug().webgpu.frames` both count turns of the loop, not presented frames (`engine/frame/loop.ts` raises both before the canvas test, the solver and the present). Any check that reads either as "the plate draws" passes on a plate that is black. `crash.mjs`'s own `drawing` (thirty beats in twenty seconds) is one. [M, checks]
  - 2026-12-25, #2332: the gap's wording had one half wrong: the engine's loop raises `crash.beats()` before   the canvas test, but not `webgpu.frames`, which the stage raises after its submit. Both still   counted a black plate, for different reasons. `beats()` is left as it is: the page itself goes by   it to tell mid-show from first run, which is a question about the loop.
  - 2026-12-25, #2332: a painted frame can still be a dark picture (a painter that drew an empty plate). The   lines that need a lit picture read pixels (`lit plate` in `macshell.mjs` and `desktop.mjs`).

## Where the controls sit (seen on the Mac, 2026-12-05)

- **55-40** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-55-40-55-10-showcontrols.md`). *(M, Antigravity; 13.5)* *The show's actions in one group; Save apart and quieter.*
  Blackout is a plain button in the far top-right corner, Record at the left of the plate bar,
  Live | Preview in its middle, and Save, the desk's one white primary button
  (`Desk.tsx:556`, `variant="primary"`), right beside Live. The brightest thing on the desk is a
  building action and the panic action is grey; "+ Panel" and the tab pencil, both layout
  edits, sit between the tabs and the status dots. **Fix:** one show group at the plate bar's
  right, always in this order: Live | Preview, Record, Blackout (Blackout with a red edge, the
  same place on every tab); Save in the default style at the left, beside the look's name it
  saves; + Panel and the pencil together as the desk's edit group. Goes with 55-2's on-air light
  and with 55-10. Pass mark: `npm run desk` green and the three show actions
  inside one 400 px span at 1280×800. *(Left open by PR #1543: blocked by `scripts/panel.mjs:1710` asserting `header?.includes('blackout-button')` until Claude updates the check; baseline span measured at 528.6 × 86.5 px at 1280×800.)*
  - 2026-12-25, #2332: Check moves and new checks owed are recorded in `docs/plan/needs/55-40-55-10-checks.md`: `scripts/panel.mjs:1695` still asserts `header?.includes('blackout-button')`, `scripts/layout.mjs:1252` measures `[data-testid="desk-tabs"]` without sibling `[data-testid="desk-edit-group"]`, and the 400 px show-group span check at 1280×800 is owed.
  - 2026-12-25, #2332: the two check moves `docs/plan/needs/55-40-55-10-checks.md` asked for are made here;   the two new checks it asks for (the 400 px show-group span, the Preview wall strip) are still   owed and the needs file now lists only those.

- **55-40-zoomchip** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-19ak-86-morning-reds.md`). (S, Antigravity, open) at 1024 wide the zoom chip is wider than the plate, so
  `npm run layout` reads two lines red (`zoomed in on perform at 1024` and `on sequence at 1024`:
  `chip outside the plate, 194 px down`). Measured on `main` at `e9e4585` before this carry: chip
  264 to 735 px, plate 303 to 696 px; the carry reads the same boxes, so the chip is 471 px wide
  against a 393 px plate. Which merge widened it was not looked for. Let the chip wrap or drop its
  labels at that width. Pass mark: both lines ok, and the 1280 and 1440 lines still ok.

## The Mac apps (read in the code; verify on the Mac)

- **55-20a** — **Shipped** 2026-12-26, #2478 (`docs/plan/log/2026-12/26-55-20abh-gpugone.md`). (S, open): "Rebuilding the plate…" is still a developer's caption. While the ladder runs, and for two more minutes after a Try again with the GPU still gone, the performer sees the old caption and no count of how long is left. The mid-show page could come back at once on a retry that fails its first ask, or the caption could say "trying again, about two minutes". Check: `npm run gpugone` (`--owed=count,retry`): the time left has to be right to 20 s and fall with the clock; Try again has to bring the page or a time back within 12 s. [S]
  - 2026-12-26, #2467: check written, `npm run gpugone -- --owed=count,retry`. The time left is the whole ladder's,   not the next ask's; a caption may say both.

- **55-20b** — **Shipped** 2026-12-26, #2478 (`docs/plan/log/2026-12/26-55-20abh-gpugone.md`). (S, open): A first load whose GPU request times out (10 s, `src/gpu/device.ts`) gets the first-run page with no ladder. A performer who reloads onto a GPU that is still coming back is told about browsers. The stored crash log knows the load before drew; the page could use that. Check: `npm run gpugone` (`--owed=reload`), with the GPU silent and with it refused at once. Trap: `previous()` hands back only the last 40 lines of that load, and a GPU that goes while pipelines are still building logs more than 40 after "device lost", so read the whole stored log (`entries()`) or store a mark of its own. [S]
  - 2026-12-26, #2478: on `?engine=worker`, the worker's `crashLog` copy carries lines to the page and keeps no ring of its own, so `priorLoadDrew()` covers the page engine only; `workerHost.ts`'s `case 'retry'` gets the single-try fix.
  - 2026-12-26, #2467: check written, `npm run gpugone -- --owed=reload`. A trap for the fix: the crash log's   `previous()` is the last 40 lines of the load before, and in three runs of five more than forty lines   (a failed build for each pipeline still waiting) came after "device lost". The first trial fix read it   there and stayed red; reading the whole stored log passed. Not covered: a second reload in a row,   when the load before is one that never drew.

- **55-20c** — **Shipped** 2026-12-26, #2489 (`docs/plan/log/2026-12/26-55-20c.md`). (S, open): `isComeback` takes any `recovery`-source line, and `standBy()` (`engine/start.ts`) writes two of them ("the stand-by card on…", "…off: the plate held"). Both follow a new device today, so the words are not wrong, but a stand-by line written at any other time would turn the chip to "recovered". A level or a tag on the real comeback line would close it; no check covered it. Check, 2026-12-26: `npm run comebackword` (`--owed=on,off`). [S]
  - 2026-12-26, #2489: `docs/plan/55-ui-red-team.md:95` still carries `(\`--owed=on,off\`)` so this PR avoids editing a section file; the daily fold marks it shipped.
  - 2026-12-26, #2489: `npm run quick -- --dry` selects `312 to run here, 188 on the Mac only` because `src/engine/start.ts` ships to the site; the full 312-check run (including browser/lab checks sharing `maclock`) was not run locally.
  - 2026-12-26, #2467: , **53-2b-4**, **54n-2e**, **54i-2d-touch**, **50d-5e-1e**, **14g-1b**, **37x-12e-j**: check written, above.

- **55-20g** — **Shipped** 2026-12-26, #2467 (`docs/plan/log/2026-12/26-restore-count-report-picture-corded-dishes.md`). (S, open): The report has no picture on a slow plate. Its screenshot gets two seconds; at one frame in three seconds it is always null (fourteen reports over 108 s, none with a picture). A report from a machine that is crawling, which is when one is sent, carries no frame. There are two waits of two seconds, `screenshot` in `src/lib/crashLog.ts` and `askNow` in `src/components/plateWorker.ts` (the engine in a worker), and both have to move. Check: `npm run slowreport` (`--owed=page,worker`). [S]
  - 2026-12-26, #2467: how long the read-back takes on a real slow plate is still unread; a plate slower than   about 6 s a frame with two ahead of it would still go without.
  - 2026-12-26, #2467: check written, `npm run slowreport -- --owed=page,worker`. It holds the wait to 30 s when   no frame ever comes, since a person is waiting on Save. Not covered: the real read-back on a real slow   machine.

## Chosen on 2026-12-05, and what is parked

- **55-20h** — **Shipped** 2026-12-26, #2478 (`docs/plan/log/2026-12/26-55-20abh-gpugone.md`). (S, open): the "GPU stopped" page comes up with other words printed across it. The
  "rebuilding the plate…" caption is never taken down when the page goes up, so it runs through the
  middle of the instructions, and on a desk that still shows its first tips the "Drag on the plate to
  pour" card sits on Try again and Reload. The page has no ground of its own, so what is under it shows
  too. Seen in the picture `gpugone` takes, 1280x800. Check: `npm run gpugone` (`--owed=over`).
