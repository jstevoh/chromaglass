# Archive: 8. The desk: the laptop is a control surface, not the show

The closed items of [`docs/plan/08-desk.md`](../08-desk.md), moved here whole by `node scripts/planarchive.mjs`
and kept for reference. Ids are unchanged: `grep -rn '<id>' docs/plan/` finds an item here or
in the live file. Stories moved before 2026-11-21 are in `docs/plan-shipped.md`, under the same numbers.
~~**8-v2** Desk v2, the owner's design of 2026-10-10: one desk in three layouts (Build,
Gig, Load-in), every panel docked, floated, folded or closed, knobs for encoders, the
panel browser (⌘P) and the Stage sheet (⌘,)~~ (shipped; story in `docs/plan-shipped.md`
§8; checks `npm run desklayout` and `npm run layout`).

~~**8-tabs** The tabs are the owner's (asked 2026-10-27): every chip across the top is a
set of panels, renamed, reordered, added (empty or a copy) and deleted from the pencil
beside them, with Perform, Sequence and Setup shipped as the three to start from. Build
and Gig fold into Perform, Load-in and the Sound screen into Setup; the Sequence and
Sound screens are panels (Songs, Sequences, Music & Drone); an older desk's rearranged
layout is kept as a tab of its own; the phone has the same tabs in More › Tabs~~ (shipped;
`src/lib/deskTabs.ts`; checks `npm run desklayout`, `npm run layout`, `npm run phone`).
Open from it:

- ~~**8-play** (M) Play, the design's screens 3a and 3b: a phone's own screen for
  someone listening, not performing (the plate edge to edge, eight dyes, Drop · Blow ·
  Press, six sliders, the looks, Follow the music, Share clip). A phone opens on it;
  `/play` is it on an iPad or a laptop~~ (shipped; story in `docs/plan-shipped.md` §8;
  check `npm run phone`'s Play part).
- ~~**8-draw-a-4** A slow show starved the pad: 3 pictures out at once gave 6.3/s at
  14 frames~~ (shipped 2026-10-29; `docs/plan-shipped.md` §8-draw-a).
- ~~**8b-6** `draftwall`'s fade line read one moment, 0.4 s after Send~~ (fixed
  2026-10-11: it watches the whole fade; story in `docs/plan-shipped.md`, 8b).
- ~~**8c** Knobs turn round their ring as well as up and down; a double-click goes back to
  the look's own value (a double tap on Play's sliders)~~ (shipped; story in
  `docs/plan-shipped.md` §8; checks `npm run desk`, `npm run layout`, `npm run phone`).
- ~~**8d-1** A CC on a board with no profile is a knob~~ (the owner, 2026-11-14:
  Iridescence, learned to CC 16, sat as a full-width slider above the Recipe's knob
  row). **Shipped**: `controlKindOf` draws an unknown board's absolute CCs as knobs; a
  slider only where a profile knows the fader. Rides still draws every control as a
  fader. Check `npm run desk`.
- ~~**8f** A QR code on the Phone · iPad panel, drawn without a library~~ (shipped; checks
  `npm run qr`, `npm run layout`).
- ~~**8f-1** The code whenever nothing is linked, and Link another while phones are~~ (shipped; check `npm run phonelink`).
- ~~**8j-2** Cards that stuck and stacked~~ (the owner, 2026-10-24). **Shipped**: a drag ends on a lost capture, a release anywhere, a buttonless move or lost focus, and one card is up at a time (`npm run layout`, `npm run phone`). Which gesture on the owner's Mac swallowed the release is not known. Story in `docs/plan-shipped.md` §8j-2 (moved 2026-10-29, 19m-2).
- ~~**8j-3** Hover cards wait much longer~~ (the owner, 2026-10-27). **Shipped** (#509): one `TIP_DELAY_MS` (1.5 s) for the knob cards and the `title=` tips (`src/lib/titleTips.ts`; `npm run layout`, `npm run phone`); the remote and cast pages do not install it. Story in `docs/plan-shipped.md` §8j-3 (moved 2026-10-29, 19m-2).

*Proposed 2026-09-28:* **pictures, not swatches, in the cue list.** In the dark a look is
picked by its name and one colour swatch (`lookSwatch`, `PhoneStage.tsx`, and the desk's
pick lists). `gallery.yml` already photographs every preset; ship those photographs as
thumbnails, and have Save Look keep a still of the plate in the preset file, sent to a
receiver once rather than in every cast state (the lesson of S0's logo, in
`docs/stability-plan.md`). The phone's Looks sheet, where rows are smallest, gains most.
*Measure:* `npm run desk` and `npm run phone` find a picture on every built-in look's
row; the cast state's size is unchanged.
- ~~**8d** A control's kind from the controller's profile: the APC40's, the Launch Control
  XL's and the nanoKONTROL2's knobs draw as knobs~~ (shipped; check `npm run desk`).
- ~~**8d-2** (S) Profiles for more boards, or a per-control "knob / slider" choice in
  MIDI learn, so a real fader on an unprofiled board can draw as one again.~~ (dropped
  by 8d-3: no panel draws a control by what it is learned to any more.)
- ~~**8d-3** One panel, one kind of control~~ (shipped; check `npm run panelkinds`). The
  owner, 2026-11-22, with a screenshot: the Recipe drew Bubbles and Saturation as
  sliders beside its own and Fluid Physics' knobs, "once again" after Iridescence on
  2026-11-14 (8d-1). The cause was 8d itself: the APC mini mk2's factory map rides those
  two on faders, and the Recipe drew a fader's control as a slider. Now the kind is the
  panel's: Rides, the Mixer and the Wall panel sliders (Gain and Gamma, 8e's two knobs
  among the Wall's slider rows, are rows now), the Recipe and every section's knobs
  panel knobs, the phone sliders. `DeskProps.kindFor` is gone. `panelkinds` renders
  every desk panel and the Wall in node, counts knobs and range inputs, and fails a panel
  that draws both kinds, the other kind, or fewer controls than it holds, and any desk
  or app file that names `controlKindOf` or `kindFor`. On main's code it fails 8 of 21
  lines (with the old lookup told half the controls are faders, the Recipe drew 133
  knobs + 133 sliders); here 21 of 21 pass.
- **8e-1** — **Shipped** 2026-12-18, #1731 (`docs/plan/log/2026-12/18-8e-1-28h-5-remote.md`). (S) The wall test from the phone. The remote has no Load-in at all (no
  corner pin, no masks), so the test pattern and Identify are on the laptop only. A
  `wall-test` action in the remote protocol (App, MIDI too) would let someone at the
  wall walk the corners with the pattern up. After 8-draw-a lands, which is in
  `RemoteControl.tsx` now.
  - 2026-12-18, #1731: Added `wall-test` to `docs/osc.md` so `npm run rig` stays consistent with `RemoteAction`.
- ~~**8g** A panel in a window of its own, for a laptop and a monitor at a gig~~ (shipped;
  check `npm run layout`).
- **8g-1** — **Shipped** 2026-12-18, #1714 (`docs/plan/log/2026-12/18-8g-panelwindows.md`). (S) The keys in a panel's window. ⌘1–3, ⌘P, Tab and the show's keys (Go,
  Blackout, R) are listened for on the desk's window, so with the focus in a panel's
  own window they do nothing. Forwarding them (or listening on both) wants a look at
  which keys a panel's text fields must keep. Esc too: the Mixer sheet in a panel's
  window closes on Esc pressed on the laptop, not in its own window.
  - 2026-12-18, #1714: No `scripts/layout.mjs` check line covers forwarded panel-window keys yet; owed in `docs/plan/needs/8g-panelwindows-checks.md`.
  - 2026-12-18, #1742: written for ⌘1–3, ⌘P, ?, B, Tab and the field; R, Space and Esc wait.
  - 2026-12-19, #1752: Space and Esc from a window are checked; R stays a Mac need in the take lane (`docs/plan/needs/8g-1-window-show-keys.md`, rewritten).
- **8g-2** — **Shipped** 2026-12-18, #1714 (`docs/plan/log/2026-12/18-8g-panelwindows.md`). (S) A panel's window after a reload. A browser will not open a window
  without a click, so a reload brings every panel back to the desk; a "Reopen the
  windows" button in the header after a reload would put them back in one click.
  - 2026-12-18, #1714: No `scripts/layout.mjs` check line covers the post-reload Reopen button yet; owed in `docs/plan/needs/8g-panelwindows-checks.md`.
  - 2026-12-18, #1742: the check it was owed is written (`npm run layout`).
- **8g-3** — **Shipped** 2026-12-18, #1714 (`docs/plan/log/2026-12/18-8g-panelwindows.md`). (S) A panel out in its window whose place goes. A layout switched to one
  without the panel, or the panel's guard closing it after an error, leaves it in its
  window with no away card, and Bring it back then puts it nowhere: it should dock it
  in the deck. And the desk itself going (the laptop's window narrowed under 1024, a
  phone-sized window) still closes every panel window; the clean screen does not.
  - 2026-12-18, #1714: No `scripts/layout.mjs` check line covers layout-switch Bring-it-back docking or `PanelGuard` Close on a popped window yet; owed in `docs/plan/needs/8g-panelwindows-checks.md`.
  - 2026-12-18, #1742: the check it was owed is written, Bring it back, failed-card Close and the desk going (`npm run layout`).
- **8-tabs-b** — **Shipped** 2026-12-22, #1940 (`docs/plan/log/2026-12/22-8-tabs-b.md`). (S) The phone draws a desk-own panel (bottles, set list, rides) as a
  button to its own sheet, not the panel itself. Draw them in place once each has a
  touch-sized body, so a tab on the phone is the whole tab.
  - 2026-12-22, #1940: the bottles line in `scripts/phone.mjs` is moved (above). The other seven in-place panels (dyes, tools, cues, rides, recipe, score, mixer) have no phone line yet; that is narrowed into `docs/plan/needs/8-tabs-b-phone-check.md`. `phone` and `live` remain `"On the laptop's desk."` because they are laptop/Mac-app-specific surfaces.
- **8-tabs-c** — **Shipped** 2026-12-22, #1937 (`docs/plan/log/2026-12/22-8-tabs-c.md`). (S) A chip dragged along the strip to reorder, beside the editor's arrows.

Open from Desk v2, each its own thread (the UI lane):
  - 2026-12-22, #1937: `TabStrip` renders its `role="tablist"` with the exact same classes, heights, `data-testid="mode-segmented"`, and `data-testid="mode-segmented-<id>"` attributes as `ui/Segmented`, leaving `ui/Segmented` untouched and keeping resting geometry identical.
  - 2026-12-22, #1937: Check owed: desktop mouse drag reorder + click suppression + Escape cancel, and phone touch drag reorder + overflowing hold-to-drag. The throwaway Playwright probe (`scratch/probe-8-tabs-c.mjs`) waited 15 minutes on `maclock` behind deploy shards (`#4 of 4`) and was stopped per the queue rule; pure-node checks (`lint`, `sizes`, `planlog`, `desklayout`, `states`, `panelkinds`, `deskmemo`, `desk`, `panel`, `readmes`, `build`, and a node math probe of `tabDropIndex`/`tabChipShift`) all ran and passed.

- ~~**8e** Load-in's Wall panel: the test pattern and Identify, and Output's Gain and Gamma
  as knobs~~ (shipped; checks `npm run wallpattern`, `npm run map`, `npm run layout`).
- **8e-2** — **Shipped** 2026-12-21, #1973 (`docs/plan/log/2026-12/21-8e-2-loadin-plate-bar.md`). (S) The design's Load-in plate bar reads "Live | Test pattern" with
  Identify beside it. Today the bar is the same in every layout (`npm run panel`, "the
  same actions on both"), so the switch is in the Wall panel, which Load-in opens by
  default. Moving it to the bar means deciding with the owner whether the bar may
  differ by layout.
  - 2026-12-21, #1973: the owner said on 2026-12-22 that Load-in's plate bar may differ from the other tabs.   So `npm run layout`'s "the plate bar and the header carry the same actions" holds each tab to its   own switch (`scripts/layoutPlateBar.mjs`): `plate-mode-segmented` once on Perform and Sequence,   `plate-wall-test-segmented` and `plate-identify` once on Load-in, and the other tab's switch   drawn nowhere. It moved out of `scripts/layout.mjs` because that file sits at the 100 KB budget.
  - 2026-12-21, #1973: Live | Test pattern and Identify are 110 px wider than Wall | Preview, so at 1440×900   Load-in's bar wrapped to two rows and dropped the plate 42 px below the other tabs. The name's   floor is 64 px on Load-in (100 px elsewhere), which keeps the bar one row there, and the   switch+Save group is pushed to the bar's right end (`ml-auto`), so Save sits in the same place   on every tab whether the bar is one row or two. Measured: plate preview y142 h414 on Perform   and Load-in at 1440×900, y184 h272 on both at 1280×800; Save at x842 on both at 1280×800   (Perform's Save was at x509 before, Load-in's at x619).
  - 2026-12-21, #1973: `scripts/panel.mjs`'s `"and they are the same actions on both"` only checks   `layoutName`, so it stays green.
- **8-draw-a-3** — **Shipped** 2026-12-24, #2123 (`docs/plan/log/2026-12/24-8-draw-a-3-oscwall.md`). (S) OSC's `/blow`, `/drop`, `/press` still take the plate's point,
  not the wall's, so a TouchOSC pad has the old pad's fault (only its middle lands
  under the finger). A `/wall/...` form, or a flag argument, as the remote's `wall`.
  - 2026-12-24, #2123: `npm run oscwall` tests the real show server wire + `parseRemoteGesture` + `pointerOnPlate` (no GPU required), and checks that `src/app/useRemote.ts` keeps passing `g.wall` into `onWall` for `blow`, `drop` and `press`.
- ~~**8j** What a knob is called, and what it does~~ (the owner, 2026-10-22: the names on
  the deck's knobs were cut to the knob's width, and a drag swapped the name for the value
  under a chip laid over the row above, so a hand could not tell which knob it had). Story
  in `docs/plan-shipped.md` §8j (moved 2026-10-29, 19m).
- **8j-1** — **Shipped** 2026-12-24, #2091 (`docs/plan/log/2026-12/24-8j-1-remote-slider-tip.md`). (S) The remote page (`RemoteControl.tsx`) has its own sliders and no card;
  its names are whole, but the line would help there too.
