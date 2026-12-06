# 49. Usability against Nielsen's ten heuristics (asked 2026-11-26)

*Asked 2026-11-26: "let's also go through using Nielsen Norman heuristics and look for
inconsistencies and other usability issues", run by Antigravity. It walked the web desk at
1440×900 and 1280×800, the phone layout at 390×844 and 412×915 and the phone remote in
Playwright with WebGPU on the owner's Mac, and read the Mac app's code (Electron was not
installed in its worktree, so 49k is from the code alone). 67 findings, scored on Nielsen's
severity scale (4 can wreck a show, 3 major, 2 minor, 1 cosmetic), grouped here into twelve
items ranked by what they risk at a gig. The screenshots and the full write-up of each finding
are in the owner's project files (`ux-review-2026-11-26/`); the ids below (H4-01: heuristic 4,
finding 1) are that review's. Six of the claims were checked against main at f3414ff before
they were written in: all six held.*

Already decided by the owner, so not reopened here: no Close-up button (Macro Zoom is the way
in), one kind of control per desk panel, no Send to wall on the plate bar, Source None when
the web app opens. A fix to any item ships its phone version in the same PR, like every other
item, and 49d continues §35's "one name for one thing".

- **49a** **shipped (#964)** *A safety net under every destructive action* (rank 1, worst severity 4, effort M). New plate, Drain, MIDI Clear and every phone or remote Random wipe the plate or the bindings on one tap, while Recipe's Randomise asks "Sure?". Back only undoes the last look fade. One slip mid-set loses the show. **Fix:** One pattern everywhere: an Undo toast for plate resets (New, Drain, Random), a two-step confirm for things that can't be undone (MIDI Clear, panel close). Bring back a visible Back on the Cues panel.
  - ~~H3-05 (sev 4, control and freedom, web/mac/phone): Desk has no undo for 'New — an empty plate', 'Drain', 'Clear', or 'MIDI Clear' — Back (⌫) only reverts the last look fade. `src/components/desk/Desk.tsx:845`, `src/components/MidiPanel.tsx:284`, `src/components/desk/DeskPanels.tsx:480`~~ **shipped (#964)**
  - ~~H5-01 (sev 4, error prevention, web/phone/mac): Destructive resets ('New — an empty plate', 'Drain', 'MIDI Clear', Phone/Remote Random) execute on one click with no confirmation. `src/components/desk/Desk.tsx:845`, `src/components/desk/DeskPanels.tsx:480,581`, `src/components/MidiPanel.tsx:284`~~ **shipped (#964)**
  - ~~H5-04 (sev 2, error prevention, web/mac): Closing any Desk panel via its '×' button gives no Undo or reminder of how to bring it back. `src/components/desk/Desk.tsx`~~ **shipped (#964)**
  - ~~H5-05 (sev 2, error prevention, web/phone/mac): SaveLookSheet and Phone save allow triggering duplicate preset names with zero collision warning. `src/components/desk/SaveLookSheet.tsx:27-36`, `src/components/phone/PhoneStage.tsx:949-966`~~ **shipped (#964)**
  - ~~H3-07 (sev 3, control and freedom, web/mac): Desktop Cues panel removed the visible 'Back' (undo cue) button, leaving mouse/touch desktop operators with no visible revert button. `src/components/desk/DeskPanels.tsx:347-355`, `src/components/RemoteControl.tsx:1197`~~ **shipped (#964)**
  - **49a-2** *The OSC page names `undo-reset`* (shipped). Added `undo-reset` to `docs/osc.md`'s Actions table; `npm run rig` is green.

- **49c** **shipped (#963)** *A narrow window keeps the desk* (rank 3, worst severity 4, effort L). Below 1024 px wide the app silently drops the desk for the old floating overlay, with retired buttons (Hide UI, Clean screen, Preset menu) and a different save flow. Snapping a window to half a screen changes the whole app. **Fix:** Fold the desk down to about 768 px (one column, collapsible panels) and retire the old overlay, or at least say on screen why the layout changed.
  - ~~H4-03 (sev 4, consistency, web/mac): Narrow desktop windows (< 1024px) abruptly leave Desk v2 for the legacy floating overlay with retired buttons ('HIDE UI', 'CLEAN SCREEN', 'PRESET ⌄'). `src/App.tsx:2530-2980`, `src/components/PresetMenu.tsx:125-131`~~ **shipped (#963)**
  - **49c-2b** *Stills for the new looks* (shipped). `npm run lookstills -- --only night-sea,louche` rendered both in the lab (240×150 WebP, 3,410 and 2,922 B; Louche from main after 48s-4, before #1041's Kick Bloom, which a still with no sound does not show). `npm run looksgrid -- --owed=preview` no longer names either; its `stills` line stays red only on the four flat moiré/velvet stills 19ak-24b left owed.
  - **49c-4** *The phone check follows the retired overlay out* (shipped, Claude). `npm run phone` took the old overlay's `liquid-water` as the sign of the laptop's layout and read Play's Speed readout with `Number()`; after 49c and 49e it failed three checks on every build (364/367). The two layout checks now look for the desk's plate (`desk-preview`), the Speed check reads with `parseFloat`: 367/367 on 49c-3's head.
  - **49c-5** *The crash report button is back on the desk and the phone* (shipped). Mounted the non-floating `<CrashReportButton />` inside `<PanelGuard name="The crash report">` in `DeskHeader` and as a tile inside `PhoneStage`'s `More` sheet, keeping only one guard and button mounted at a time.
  - **49c-6** *Two more checks follow the desk that stays* (shipped, Claude). Main's `npm run intro` line 5 pressed the desk at the left column's foot, where 49f's Shortcuts button now sits, and read the control as "no bare desk": it now walks up the column to the first bare point. `npm run liveshow` held that a window narrowed to 900 x 800 loses the Live Show panel (the old overlay) and owed a live chip for it (37x-4d-4); 49c-3's folded desk keeps the panel, so the line now holds that narrowed the panel stays on screen and live and nothing stops, and 37x-4d-4 is superseded. The crash report button the overlay carried is 49c-5 (Antigravity).

- **49i** **shipped (#972)** *Readable in a dark room* (rank 9, worst severity 3, effort S). 9–10 px text and controls at 25–40% opacity in Tools, MIDI, Songs and the remote. A performer glancing down in the dark can't read them. **Fix:** A floor of 12 px text and 60% opacity for anything you have to read or press, checked by a script over the desk and phone.
  - ~~H8-03 (sev 3, minimalist design, web/phone/mac): Dark-room legibility failures: 9-10px text and 0.25-0.40 alpha controls in Tools, MidiPanel, SongsPanel, and Remote. `src/components/desk/DeskPanels.tsx:797,828`, `src/components/MidiPanel.tsx`, `src/components/SongsPanel.tsx`~~ **shipped (#972)**
  - ~~H8-05 (sev 1, minimalist design, web/mac): AccountSheet and RecordPanel rely on sub-11px secondary labels ('Upgrade to Pro' 10px, rail headings 10.5px) on dark surfaces. `src/components/SettingsPanel.tsx:330`, `src/components/RecordPanel.tsx:180-188`~~ **shipped (#972)**
  - **49i-guard-2** *The closed states* (shipped). `npm run readable` now opens, inside each desk tab and settings section, everything that says it is closed (aria-expanded false, aria-haspopup, a lone ⋯ … ⋮ ▾) and hovers one of each kind of opacity-0 control, judging only what the click drew; the set's ⋯ list, the liquid draft (`liquid-design` now says aria-expanded) and a hover reveal are required by name. 52 closed parts walked, all at the floor; a made-up panel proves it fails a hidden 10 px note, a 0.4 menu item and a 0.5 hover ×, and counts a button that only claims to open as not found. Desk 40, phone 18, remote 2 views; 25,513 elements judged (closed parts out of the floors).
  - **49i-guard-3** *Type the walk still cannot reach* (open, found in 49i-guard-2). States no fresh page shows are under the floor in the source: `RunLocallyCard` (10–11 px, `text-white/45`), the cast pairing in `CastNetworkItems` (11 px at `opacity-50`), a cue's ♪ song badge (`DeskPanels.tsx`, 11 px, drawn only when a cue has a song) and `ui/index.tsx`'s row note (11 px). Raise each, and give the walk a set with a song cue and the cast sheet's pairing step.

*Carried on 2026-12-05 by the UI red team (§55): what 49b, 49d, 49h and 49i left half done is
in 55-13, 55-14, 55-3 and 55-24, taken by the next thread or Antigravity job that touches the
desk or phone file.*
