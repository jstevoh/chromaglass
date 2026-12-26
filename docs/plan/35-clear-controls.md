# 35. Clear controls: on reads on, one name for one thing (asked 2026-10-24)

*Asked 2026-10-24, the Video panel open with a loop playing: "I really can't tell what
buttons are turned on/off ... I can't tell what state things are in." Then: "there are
multiple buttons called video!" The owner likes the modular panels (dock, float, fold)
and wants them kept as they are: what changes is how state is drawn, what things are
called, and later where they go. The audit behind this (heuristics from Nielsen Norman's
visibility of system status and consistency, WCAG 1.4.11's 3:1 for a state's cue, every
desk panel, phone sheet, the remote and Draw) is in the project's shared files.*

- **35a-2** What phase 1 left, each because it moves a check's input or a layout:
  - Sliders standing in for switches: the phone's Press · thin gap and Two Projectors
    (`phone.mjs` drives the first as a range by keyboard), the remote's two remaining (788,
    822 as of 4397c83); ~~Settings' Auto Spin and Spin Direction (stepped sliders with three
    named stops, which want a Segmented that keeps MIDI learn and the pins)~~ and the remote's
    Auto Spin **shipped 2026-11-29** (re-carried #761: `Segmented` with `settingKey` and `PinChips`).
  - Touch targets under 44 px: the Play handle, the remote's layer dots, tool chips, dye
    swatches and cue strip, LaptopLink's button, Settings' rail on a phone, `Toggle`'s
    36 px row and `PanelFrame`'s 24 px icons.
  - ~~The remote's two Blackouts share the test id `remote-blackout` (one per layout).~~ One
    Blackout since 35f (the bar under the thumb), so one test id.
  - The phone dock's Motion dot stands for two states (Evolve or Tilt) at once.
  - ~~Groups dimmed to 50% while their parent is off (the phone's Show, Evolve and Spin
    rows): legible, but a third way of saying off; make them `disabled` with the reason.~~ **Shipped (#972)** (`PhoneStage.tsx` / `ui/index.tsx` `Slider`: `disabled` on Follow the song, Evolve speed, Spin rate, Beats a turn, and Reverse with `'Off'` badge and hint text; no half-opacity wrapper).
  - ~~"All settings…" twice on the desk (DeskPanels' rides and recipe) beside "+ Panel".~~ The
    status bar's alone since 35c-5.
  - ~~"Sound" in the layout switch next to the Sound dot that opens the same panel.~~ Gone with the
    layout switch: the tabs are Perform, Sequence and Setup (found in 35c-5's sweep).
  - The hand-built pick-one grids in Settings (On a New Song, Render Style, Film Stock,
    folds, Second Screen, Viscosity) are lit and stated now; `Segmented` takes a number id and a
    title per option since 2026-11-29 (`[id, text, kbd, title]`, re-carried #761), so these
    hand-built grids can fold into it.
- ~~**35-owed**~~ **Shipped** 2026-11-29 (re-carried #761, written 11-08): `npm run clearleft` 4/4,
  `--owed` gone from `scripts/checks.json`. Was: *Checks written first* (2026-11-07) for the four of these that are a build with an
  answer the source can show, `npm run clearleft -- --owed=pace,spin,tray` (logic): `pace`
  (35d-2, the remote's Speed and Evolve Speed draw `PaceTrack`), `spin` (35a-2 and 35f-2, Auto Spin and
  Spin Direction picked from their named answers in Settings and on the remote, keeping `settingKey`),
  `tray` (35g-2, a `SlideMount` on the remote's looks, its cue strip and the Sequencer's stages) and
  ~~`dimmed` (35a-2, the phone's Show, Evolve and Spin rows `disabled`, no group at half opacity)~~ (**shipped (#972)**). The other
  three read owed on main. 35a-2's touch targets under 44 px are not among them: only a page measures
  a target, so they want a line in `npm run phone` first (open).
- **35b-2** What regrouping showed, none of it moved in 35b because each is a change inside a
  section (35c's work) or a different surface:
  - ~~Plates & LED holds the platform's spin, which is Motion's.~~ Moved to Plate Spin in 35c-2.
  - The pin picker (`PickList`) and the command palette still list by section, not by the seven
    groups; the same headings would find a setting faster there.
- **35e-3** What the readings left, none changed because each moves a look or waits on another step:
  - **The lamp's colour is a multiply on the finished picture,** which is the lamp's spectrum times a white
    surface exactly, and the lamp's spectrum times a dye only to the eye's three responses. The real thing is the
    Planck spectrum entering `spectralThrough`'s six bands before the eye sums them, so a deep blue dye under
    3200 K goes darker and more violet than a multiplied blue does (it already goes to a near black in the
    lab picture). Named shortcut; replace it. (The warm end's brightness is settled: see 35e-4.) Two more shortcuts: the neutral is the 6500 K blackbody, not D65 (sRGB's white,
    which sits a little off the blackbody curve), so the figure is approximate; and the full blackbody ratio is
    what a camera or film balanced for daylight records, where an eye in the room would partly adapt to the warm
    light and see less orange.
  - **Velvet Underground (0.25) keeps its colour** to under 2% in blue, because its number kept its meaning. Lucky
    still draws 0 to 0.8, so it never reaches the halogen. (Home Movie moved: 35e-4.)
  - **Evolve wanders Lamp Warmth by a fifth of its travel,** which is now a fifth of 3.75: from a look at 0.25 up
    to 1, from a look at 3 over the whole warm end. Pull it in (a per-dial span) if that reads as too much.
  - **The viscosity drip is slow motion at one factor.** The ratio between thin and thick is the
    physics (Stokes's terminal speed, the solver's 1 and 20 mm²/s); the thread behind a thick drop is
    drawn stretching at the drop's speed, not solved, and a real thread at this viscosity pinches off in
    microseconds. Named shortcut.
  - **One tank, one bottle.** The Dye Budget is a number for the whole plate and each layer, so the
    bottle in hand shows it and the rest stand full; a per-liquid supply (a bottle that empties and is
    refilled) waits for the volume model (18c-2).
  - The legacy bench's bottle list in `App.tsx` (the `liquid-…` test ids) still draws round swatches.
  - The remote has no bottles or bulb (the owner's remote has Dye Budget and Lamp Warmth as sliders).
- **35g-2** What the tray left:
  - **The drum has 10 slots, a real tray has 80.** At 28 px 80 slots is a grey ring, so one click turns the
    drawing 36 degrees, not 4.5. Named shortcut of the picture; nothing about any look.
  - **The tray does not know about the phone's cue.** It clicks when the stage's look changes (the tray is
    the stage, not the cue); a cued look on the desk shows only its mount behind the arrow.
  - ~~**The remote and the Sequencer's stage list still show flat swatches** (`RemoteControl`, `SequencerPanel`)~~
    Shipped 2026-11-29 (re-carried #761: `SlideMount` on `remote-preset-*`, the remote's cue strip and the
    Sequencer's stages, `presetSwatch` in `ui/Playful.tsx`); the command palette and Add to Set sheet still
    show flat swatches.
  - **The film is two colours.** The mount shows the first two palette colours of a look's contract, as the
    cue rows always did, not a render of the look; a photograph of each look (the gallery's) would be a
    truer slide.
- **35f-2** What batch C left:
  - **The VU reads the plate's volume, not decibels.** The dial is marked 0 to 100 in the plate's own volume
    unit (the loud end of the ear's range at 85, `soundLevels.ts`), because that is what the ear gives and the
    gain stages before it are not the app's to know. A dial in dBFS would need the analyser's raw peak.
  - **A take is not a tape with an end.** The reels fill in ten minutes (`TAPE_SECONDS`) and a longer take
    leaves the right reel full and still turning at v / r. Named shortcut of the picture, not of any recording.
  - **The ring stands still only up to 32 beats a turn.** Past that it has too few dots for the dish's turn
    between two beats and creeps at the alias (48 beats at 120 bpm: 7.5 degrees a second back).
  - **The mic-heard tempo lights the ring but not the tap pad's beat light.** The pad polls the tempo source
    (tap, MIDI clock, typed), which a heard beat does not set; the ring takes the beat grid's tempo when
    nothing was tapped. Lighting the pad from the grid is a follow-up if the owner wants it.
  - The remote's Record and tempo are still plain buttons (Auto Spin is a `Segmented` since 2026-11-29), and the Settings Source row has no meter (the needle is in the Sound sheet).
  - 2026-12-19, #1785: `remote-record` in `src/components/RemoteControl.tsx` now draws `<TapeReels>`; the Settings Sound Source meter already shipped in `35c-7` (`SoundPanel.tsx` inside `SoundSection.tsx`). Remote tempo / `Record makes` remain open (`docs/plan/needs/35f-2-remote-record-tempo.md`), and `npm run panel` / `scripts/draw.mjs` still lack a check line asserting `<TapeReels>` on `remote-record`.
  - 2026-12-19, #1792: `remote-record` in `src/components/RemoteControl.tsx` now draws `<TapeReels>`; the Settings Sound Source meter already shipped in `35c-7` (`SoundPanel.tsx` inside `SoundSection.tsx`). Remote tempo / `Record makes` remain open (`docs/plan/needs/35f-2-remote-record-tempo.md`), and `npm run panel` / `scripts/draw.mjs` still lack a check line asserting `<TapeReels>` on `remote-record`.
  - 2026-12-19, #1822: `remote-record` in `src/components/RemoteControl.tsx` now draws `<TapeReels>`; the Settings Sound Source meter already shipped in `35c-7` (`SoundPanel.tsx` inside `SoundSection.tsx`). Remote tempo / `Record makes` remain open (`docs/plan/needs/35f-2-remote-record-tempo.md`), and `npm run panel` / `scripts/draw.mjs` still lack a check line asserting `<TapeReels>` on `remote-record`.
  - 2026-12-19, #1937: `remote-record` in `src/components/RemoteControl.tsx` now draws `<TapeReels>`; the Settings Sound Source meter already shipped in `35c-7` (`SoundPanel.tsx` inside `SoundSection.tsx`). Remote tempo / `Record makes` remain open (`docs/plan/needs/35f-2-remote-record-tempo.md`), and `npm run panel` / `scripts/draw.mjs` still lack a check line asserting `<TapeReels>` on `remote-record`.
  - 2026-12-22, #1937: the optional protocol change is the owner's decision.
  - 2026-12-19, #2006: `remote-record` in `src/components/RemoteControl.tsx` now draws `<TapeReels>`; the Settings Sound Source meter already shipped in `35c-7` (`SoundPanel.tsx` inside `SoundSection.tsx`). Remote tempo / `Record makes` remain open (`docs/plan/needs/35f-2-remote-record-tempo.md`), and `npm run panel` / `scripts/draw.mjs` still lack a check line asserting `<TapeReels>` on `remote-record`.
  - 2026-12-22, #2006: the optional protocol change is the owner's decision.
  - 2026-12-19, #2097: `remote-record` in `src/components/RemoteControl.tsx` now draws `<TapeReels>`; the Settings Sound Source meter already shipped in `35c-7` (`SoundPanel.tsx` inside `SoundSection.tsx`). Remote tempo / `Record makes` remain open (`docs/plan/needs/35f-2-remote-record-tempo.md`), and `npm run panel` / `scripts/draw.mjs` still lack a check line asserting `<TapeReels>` on `remote-record`.
  - 2026-12-22, #2097: the optional protocol change is the owner's decision.
  - 2026-12-19, #2332: `remote-record` in `src/components/RemoteControl.tsx` now draws `<TapeReels>`; the Settings Sound Source meter already shipped in `35c-7` (`SoundPanel.tsx` inside `SoundSection.tsx`). Remote tempo / `Record makes` remain open (`docs/plan/needs/35f-2-remote-record-tempo.md`), and `npm run panel` / `scripts/draw.mjs` still lack a check line asserting `<TapeReels>` on `remote-record`.
  - 2026-12-22, #2332: the optional protocol change is the owner's decision.
  - 2026-12-19, #2035: `remote-record` in `src/components/RemoteControl.tsx` now draws `<TapeReels>`; the Settings Sound Source meter already shipped in `35c-7` (`SoundPanel.tsx` inside `SoundSection.tsx`). Remote tempo / `Record makes` remain open (`docs/plan/needs/35f-2-remote-record-tempo.md`), and `npm run panel` / `scripts/draw.mjs` still lack a check line asserting `<TapeReels>` on `remote-record`.
  - 2026-12-22, #2035: the optional protocol change is the owner's decision.

- **35f-2a** (S, open): add a non-assistant phone tempo tap / `Record makes` protocol action in `src/lib/remoteProtocol.ts`, `src/app/useRemote.ts`, and `server/remote-server.js` if `RemoteControl.tsx` is meant to expose Tap Tempo or `Record makes` (`Segmented`).
  - 2026-12-24, #2097: (2026-12-24, no code changed): blocked on an owner decision (`docs/plan/needs/35f-2-remote-record-tempo.md`, `Need: owner`; `docs/plan/35-clear-controls.md:96,98`, "the optional protocol change is the owner's decision") and on cross-domain protocol/server changes (`src/lib/remoteProtocol.ts`, `src/app/useRemote.ts`, and `server/remote-server.js`, where `assistant-tempo` and `assistant-record` remain in `ASSISTANT_ONLY`). `RemoteControl.tsx` still exposes no Tap Tempo or `Record makes` control, and no check exists yet for a phone protocol action. An owner decision on whether the phone remote should expose Tap Tempo or `Record makes`—plus a Claude brief/PR covering `server/remote-server.js` and the protocol export—clears it.
  - 2026-12-24, #2332: (2026-12-24, no code changed): blocked on an owner decision (`docs/plan/needs/35f-2-remote-record-tempo.md`, `Need: owner`; `docs/plan/35-clear-controls.md:96,98`, "the optional protocol change is the owner's decision") and on cross-domain protocol/server changes (`src/lib/remoteProtocol.ts`, `src/app/useRemote.ts`, and `server/remote-server.js`, where `assistant-tempo` and `assistant-record` remain in `ASSISTANT_ONLY`). `RemoteControl.tsx` still exposes no Tap Tempo or `Record makes` control, and no check exists yet for a phone protocol action. An owner decision on whether the phone remote should expose Tap Tempo or `Record makes`—plus a Claude brief/PR covering `server/remote-server.js` and the protocol export—clears it.
  - 2026-12-24, #2071: (2026-12-24, no code changed): blocked on an owner decision (`docs/plan/needs/35f-2-remote-record-tempo.md`, `Need: owner`; `docs/plan/35-clear-controls.md:96,98`, "the optional protocol change is the owner's decision") and on cross-domain protocol/server changes (`src/lib/remoteProtocol.ts`, `src/app/useRemote.ts`, and `server/remote-server.js`, where `assistant-tempo` and `assistant-record` remain in `ASSISTANT_ONLY`). `RemoteControl.tsx` still exposes no Tap Tempo or `Record makes` control, and no check exists yet for a phone protocol action. An owner decision on whether the phone remote should expose Tap Tempo or `Record makes`—plus a Claude brief/PR covering `server/remote-server.js` and the protocol export—clears it.
- **35d-2** What batch A left: ~~the remote's own sliders (Speed and Evolve Speed in `RemoteControl.tsx`) have
  no snail and hare~~ (shipped 2026-11-29, re-carried #761: `RemoteSlider.tsx` draws `PaceTrack`), and the remote has no group colours; the phone's Settings sheet takes the cap colours
  only on its rail headings, since its sliders are the white-thumbed `set-range`; Kaleido Spin on a knob has
  its hare at both ends but no snail at the stop in the middle (the slider has one under the track). Batches B
  (liquid in the controls) and C (show hardware) have shipped (35e, 35f), and item 12 (35g), the last.
  - 2026-12-22, #1955: The remote's snail-and-hare item is closed by reversal, not by building it: the owner   asked on 2026-12-22 for every slider to be the same, so no control draws the animals now.   `docs/judging.md` 77 item 2 now says the pace controls look like every other.
  - 2026-12-22, #2006: The remote's snail-and-hare item is closed by reversal, not by building it: the owner   asked on 2026-12-22 for every slider to be the same, so no control draws the animals now.   `docs/judging.md` 77 item 2 now says the pace controls look like every other.
  - 2026-12-22, #2097: The remote's snail-and-hare item is closed by reversal, not by building it: the owner   asked on 2026-12-22 for every slider to be the same, so no control draws the animals now.   `docs/judging.md` 77 item 2 now says the pace controls look like every other.
  - 2026-12-22, #2332: The remote's snail-and-hare item is closed by reversal, not by building it: the owner   asked on 2026-12-22 for every slider to be the same, so no control draws the animals now.   `docs/judging.md` 77 item 2 now says the pace controls look like every other.
  - 2026-12-22, #2035: The remote's snail-and-hare item is closed by reversal, not by building it: the owner   asked on 2026-12-22 for every slider to be the same, so no control draws the animals now.   `docs/judging.md` 77 item 2 now says the pace controls look like every other.
- **35c-6d** (found in 35c-6c) The Mac app opens its show window at 1440×900 whatever the screen
  (`desktop/main.js`; the native shell's `ShowWindow.swift` the same as content), so on the
  MacBook Pro's 1512×982 it is a short desk with room to spare, and on the Air macOS trims it. Open
  idea: open it at the screen's work area (or remember the last size), so the app's desk is the
  browser's. Check before it ships: the Mac's framecost and jitter rows are taken in that window,
  so a larger plate moves their baselines.

- **35c-11** (S, open): `npm run panel`'s Lamp Warmth line finds the pin's range with a source
  regex on one named file, and has now followed the row twice (`deskPins.ts`, then the learnable
  rows). A read that finds the row wherever it is written, and still proves the row names
  `LAMP_WARMTH_MAX` rather than repeating its number, would not need a third edit.
