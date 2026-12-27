# src/components/desk

The desk: the laptop's control surface around the plate. Perform and Design are layouts of one `Desk` (`lib/deskLayout.ts`), with tabs, panels that dock or float, rides and the cue list.

## Start here

- `Desk.tsx` (44 KB, grep it): `Desk`, the layout, its slots and panels; groups `Wall | Preview` (or Load-in's `WallTestBar`), `RecordControls`, and red-edged `Blackout` at the plate bar's right (`plate-show-group`), with default `Save` beside the look's name at the left (PLAN 55-40).
- The plate's hole is a contract with the Mac app (PLAN 13-native-1h-13). The desk's root (`data-desk`) lies across the whole window with an opaque background, and the plate's canvas is laid over the empty box in the layout marked `data-plate-hole` (`data-testid="desk-preview"`). When the Mac app draws the plate on Metal under the page, its clear style (the script in `mac/Sources/ChromaGlassNative/PlateUnderPage.swift`) names both: it takes the root's background off while it holds the hole and paints it again as the hole's own shadow, so the desk looks the same and the box alone is see-through. Renaming either attribute, or putting an opaque box inside the hole, covers the Metal plate; `metalpage` lines 8c and 8d fail when it does.
- `deskProps.ts`: `DeskProps`, `Cue`, `SetAction`, `SetItemAction`: everything `App.tsx` passes in (including optional `toolMidi` for MIDI-learning the tool's Amount, PLAN 47f-5). `Cue.lookId` is the look an item's chip pictures (PLAN 34b-6); the Cues panel draws the set and the saved looks as `LookChip`s (`../ui/LookChip.tsx`), shared with the phone.
- `DeskPanels.tsx` (54 KB, grep it): `PanelBody`, `panelMeta`: what each panel draws.
- `DeskHeader.tsx`: `DeskHeader`, `DeskDots`, the top bar and status pills (`SoundStatusDot` subscribes to `earView` through `app/earNow.ts` while sound is on to pass a 0..1 `level` bar to `StatusDot`, and the "No sound · pick a source" chip uses `StatusDot`'s warn attention tone and glyph while Silent, PLAN 55-4, 55-15b). The `Wall` pill is status only (PLAN 55-10), and `editAction` (`+ Panel`) sits with the tab pencil in `desk-edit-group` (PLAN 55-40).
- `DeskPlateHint.tsx`: `DeskPlateHint`, the three lines over the plate on a person's first three starts, gone at the first stroke (PLAN 55-4; the count is `lib/startHints.ts`'s, shared with the phone's gesture hint).
- `WallPreviewStrip.tsx`: `WallPreviewStrip`, `WallPreviewStripProps`, Preview's live `#liquid-canvas` thumbnail (`wall-preview-thumb`) and labelled `Send to wall ⌘⏎` button (`send-to-wall`) shown above the plate only while in Preview with a wall up (PLAN 55-10).
- `QrCodeImage.tsx`: `QrCodeImage`, an address as a QR code (moved out of `DeskPanels.tsx` so the remote's Guests card can draw one). The Phone · iPad panel's Guests rows and the header's `N guests · Put out` are `../GuestsControls.tsx` (`GuestsControls`, `GuestsRemoteCard`, `GuestsKill`), shared with the remote (PLAN 14m-guest).
- `TabStrip.tsx`: `TabStrip`, the tabs (draggable along the strip to reorder, PLAN 8-tabs-c) and their editor; optional `editGroupLead` groups `+ Panel` beside the tab pencil outside `desk-tabs` (PLAN 55-40).
- `HomeGhost.tsx`: `HomeGhost`, `HomeGhostItem`, `HOME_GHOST_SNAP_PX`, `findHomeGhostHit`, `interleaveGhosts`: dashed Perform home-spot ghosts in edit mode and while dragging, clicking or dropping on/near one snaps the panel back to its Perform place (PLAN 55-44).

## Contracts

- `App.tsx` owns settings and show state, with the hooks in `src/app/`, and hands them down through `DeskProps`; the desk changes them only through those callbacks.
- One panel, one kind of control (PLAN 8d-3): `RidesBody` draws sliders, `ControlGrid` (the Recipe and every section's knobs panel) draws knobs, whatever a control is learned to. `DeskProps.kindFor` is gone with that rule; `controlKindOf` in `lib/midi.ts` still names a board's faders but nothing draws by it. `ControlGrid` sets three knobs to a row when narrow, four in a 352 px panel, and six in a panel 370 px wide inside (the Macro panel, PLAN 35c-6b, 55-13).
- Layout and tabs come from `lib/deskLayout`, `lib/deskTabs` via `hooks/useDeskLayout`.
- Imports `src/lib`, `src/types`, `src/brand`, `../ui` and a few siblings (`MixerPanel`, `VideoShelf`, `SongScore`, `PanelGuard`, `MidiActivity`, `CrashReportButton`, `ToolAmount`, `AlphaBadge`, `portalBody`), plus `app/projectorNow` from `WallTestBar` (the same holder pattern as `phone/PhoneRecordExtras`). Never `src/gpu` or `LiquidVisualizer`.
- `phone/PhoneStage.tsx` reuses `TabStrip`. `App.tsx` and the hooks in `src/app/` import the desk's types (`Cue`, `SetAction`, `Command`).

## Files

- `AddToSetSheet.tsx`: add a look to a set list; shows plain-text `MadeCredits` from imported files (PLAN 61b-3).
- `CommandPalette.tsx`: the Cmd-K box (`Command`).
- `LooksGrid.tsx`: the desk's Looks grid (`LooksGrid`, `looks-grid-open`, `looks-grid-<id>`, `looks-view-all`, `looks-view-stack`, `looks-stack-page`, `looks-stack-note`, PLAN 34b-1, 16a-stacks-c; opened from `DocMenu`'s `Looks grid` item since PLAN 55-27).
- `PanelBrowser.tsx`: every panel, Cmd-P.
- `PanelWindow.tsx`: a panel in its own window (`openPanelWindow`, `PanelWindow`, `loadReopenPanels`, `saveReopenPanels`): forwards show/desk keys (PLAN 8g-1) and persists open window ids across reloads (PLAN 8g-2).
- `OnAirPill.tsx`: `OnAirPill`, `OnAirPillProps`, `destinationInTrouble`, `showInTrouble`, `formatDuration`, the top-bar "On air m:ss" pill (`live-on-air`, PLAN 55-2) in the live tone while sending and solid red when any destination is retrying or refused, or the sound is silent (PLAN 13-native-9c-sound); clicking it opens the Live Show panel. The helpers are exported so the status strips' on-air slots, desk and phone, keep the same trouble rule and clock.
- `PickList.tsx`: what rides on a strip (optional `touch` prop for 48 px phone rows, PLAN 8-tabs-b).
- `RecordControls.tsx`: the one Record button.
- `SaveLookSheet.tsx`: save a look, tied to a song.
- `tools.ts`: `DESK_TOOLS`, tools and their letters.
- `stageMode.ts`: `StageStatus`, `StageSlotLive`, `StageSlotArmed`, `StageSlotEar`, `StageSlotWall`, `StageSlotLost`, `StageStatusInput`, `isStageMode`, `applyStageModeAttr`, `buildStageStatus`, `countMissingCues`, `stageStatusEqual`, `slotState` — Stage mode (`stageMode` setting) DOM theme attribute helper and the five-slot status model (PLAN 54i-11). Labels put the state first ("Paused · Song", "Quiet · Mic", "Live · Projector"); `slotState` splits one at its first " · " so a narrow strip shows the state and drops the detail. Its `helperLost` input puts the Mac app's lost Metal helper in the Lost slot (PLAN 13-native-6b-14j; `src/app/useDeskHandlers.ts` reads it from `plateMac.ts`).
- `StageStatusStrip.tsx`: `StageStatusStrip`, `StageStatusStripProps` — fixed single-row status strip (`stage-status-strip`) across every desk tab for live, armed, ear, wall and lost, with Stage mode switch; a sixth slot, `stage-slot-air`, leads while the Live Show streams (PLAN 55-2). A size container: details, then category words, give way as it narrows so no state is cut (`npm run stagemode` 2c, `npm run liveshow` 55-2 lines).
- `LaptopRemote.tsx`: `LaptopRemoteButton`, the status bar's Laptop remote in the iPhone/iPad app only (`desk-laptop-remote`, PLAN 12 step 4a), the same `goRemote()` as the phone's More tile.
- `LiveFor.tsx`: `LiveFor`, the plate bar's "live for m:ss" clock on its own one-second tick (`DeskProps.liveSince`; PLAN 46f: it was a string from `App()`, which rendered once a second for it).
- `WallTestBar.tsx`: `WallTestBar`, Load-in's (`setup`/`loadin`) plate bar `Live | Test pattern` switch (`plate-wall-test-segmented`) and `Identify` button (`plate-identify`), driving `useOutput`'s one `WallTest` state via `app/projectorNow.ts` (PLAN 8e-2).
- `../ReadyPanel.tsx` (beside this folder, shared with the phone): `ReadyPanel`, the Ready panel (`ready`, an own panel in the Stage group, first on the Setup tab's deck, PLAN 54r-6, 54r-6b): the pre-show list from `app/readyNow.ts`'s `useShowReady()` (`ready`, `ready-headline`, `ready-line-<id>` with `data-state`, `ready-fix-<id>`), and, whenever the wall's output is running (a show window open or not), the load-in card (`ready-card`: `ready-wall-test`, `ready-identify`), the same `askProjector` calls as `WallTestBar`. The lines are drawn by `../ReadyList.tsx`, which the remote controller page's card (`../RemoteReady.tsx`, `remote-ready`) draws too. It takes no props, so `panelBodyEqual` holds it equal always. `phone` draws 44 px controls.
- `Desk.tsx`, `deskProps.ts`, `DeskPanels.tsx`, `DeskHeader.tsx`, `TabStrip.tsx`: above. `DeskProps.status.audio` is a node, not a string: the level in it is `EarPercent`, which renders itself. `DeskProps` includes `onBack`/`canBack` (Cues panel Back button), `onPanelClosed` (panel close Undo toast, PLAN 49a), optional `note` / `description` on `Cue` and `savedLooks` so Cues and Your saved looks show saved-look notes (PLAN 49d), and optional `made` on `savedLooks` plus `onExportSaved` in `DocMenu` (PLAN 61b-3); `SaveLookSheet` warns on duplicate names (`existingLooks`, `onReplaceExisting`).
- `deskEqual.ts`: per-panel and per-settings-slice comparators (`panelBodyEqual`, `phoneStageEqual`, `cuesEqual`, `ridesEqual`, `recipeEqual`, `bottlesEqual`, `dyesEqual`, `toolsEqual`, `knobsEqual`, `mixerBodyEqual`, `sectionBodyEqual`, `sameMixerSettings`, `samePhoneStageSettings`, `sameSettingsKeys`, `sameSettingsBut`, `sectionOwnKeys`, `patchesEmbedEqual` (the docked Patches panel's, PLAN 53-13-2b), `SECTION_SETTING_KEYS`, `MIXER_SETTING_KEYS`, `PHONE_STAGE_SETTING_KEYS`) for `React.memo` on the desk and phone (PLAN 46h). Settings sections and the phone skip a render only for a setting another panel claims (`sameSettingsBut`), so a switch, a picker or a new setting always redraws; `npm run deskmemo` holds that and the phone's list against what its files read.

## Checks

`npm run panel`, `npm run desk` and `npm run panelkinds` (no panel draws both knobs and sliders), layout at 1440, 1280 and 1024 wide in a browser, and `desklayout` (layouts and tabs, in node). The mixer's panel: `mixer`, `rowfade`. A new or changed setting: `panel`, `desk` and the `setting-auditor` agent. Every desk feature ships its phone version in the same PR.

`DeskProps.screens` holds `songs` and `sequences`. The `player` screen (Music & Drone) is
the top of the Sound section since PLAN 35c-7, and its id is in `MERGED_SECTIONS`
(`lib/settingsMap.ts`), so a saved layout with it opens Sound.
