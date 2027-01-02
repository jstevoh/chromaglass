# src/components/phone

The app laid out for a thumb: the phone's stage for performing and Play for listening. `App.tsx` picks this layout with `app/usePhoneLayout.ts`, which asks `lib/phone.ts` (`wantsPhoneLayout`).

## Start here

- `PhoneStage.tsx` (72 KB, grep it): `PhoneStage`, `PhoneStageProps`, `PhoneTool`, `PhoneLook`, `PhoneTabs`: the phone's desk.
- `PhonePlay.tsx`: `PhonePlay`, `PhonePlayProps`: Play, for someone listening.
- `BandStrip.tsx`: `BandStrip`, a patch cord's frequency band.
- `AreaPicker.tsx`: `AreaPicker`, which area of the dish a cord works in.

## Contracts

- `App.tsx` owns the settings and passes them in as props, like the desk.
- What a finger does is read in `lib/playGesture.ts`; the touch handlers on the plate are in `engine/pointer.ts`; tilt is `hooks/useDeviceTilt`.
- Imports `src/lib`, `src/types`, `../ui`, `hooks/useEscape`, `hooks/useDeskLayout`, `desk/TabStrip`, `settings/FeedbackPane` (the More sheet's Feedback, the same pane as Settings) and a few siblings (`SoundPanel`, `SystemSoundNote`, `InputLostNote`, `InputFactsNote`, `MixerPanel`, `VideoShelf`, `SongScore`, `PanelGuard`, `CrashReportButton`). Never `src/gpu`.
- `settings/PatchesSection.tsx` reuses `BandStrip` and `AreaPicker` on the laptop.
- Every feature ships its phone version in the same PR.

## Files

- `AreaPicker.tsx`: area picked on a plate thumbnail.
- `BandStrip.tsx`: the band, dragged on a spectrum.
- `PhonePlay.tsx`: Play.
- `PhoneRolls.tsx`: `PhoneRolls`, the Play sheet's two part rolls beside Stage mode (`play-mash` "Mash-up", `play-recolour` "New colours", PLAN 10-mash): the desk's Mash-up and Re-roll colours through the same handler (`PhonePlayProps.onShuffle(kind?)`), 44 px tall and on screen without a scroll (`npm run mashpress`).
- `GuestPad.tsx`: `GuestPad`, the guest's own page (`?guest=1`): Drop, Blow and Finger, the dyes and a plate to touch, nothing else (PLAN 14m-guest).
- `PhoneDawBridge.tsx`: `PhoneDawBridge`, the More sheet's DAW bridge switch, followed instance label and instance switcher, and slot bindings (PLAN 13.7a, 13.7b-hostfirst).
- `PhoneReady.tsx`: `PhoneReady`, the More sheet's **Ready for the show** card (`phone-ready`, PLAN 54r-6): the desk's `ReadyPanel` in the phone's card, with 44 px controls. The same list from the same stores, so the phone and the desk cannot disagree.
- `PhoneGadgets.tsx`: `PhoneGadgets`, the More sheet's **Gadgets** card (`phone-gadgets`, PLAN 61a-6): the shared `GadgetsPanel` with 44 px touch targets, shown only when the show server has sent `device-list` (phone layout of the laptop's page, never `?remote`). The one-press Stop all is `GadgetsStopAll touch` from the same file, in the top bar of `PhoneStage` and at the foot of `PhonePlay`, there only while gadgets are on.
- `PhoneAddons.tsx`: `PhoneAddons`, the More sheet's **Add-ons** card (`phone-addons`, PLAN 61c-2): the shared `AddonsPanel` with 44 px touch targets, always shown so the performer can manage add-on files and read refusal messages. The one-press Stop all is `AddonsStopAll touch` from `../AddonsPanel.tsx`, beside `GadgetsStopAll` in `PhoneStage` and `PhonePlay`, shown only while an add-on runs.
- `PhoneCartridges.tsx`: `PhoneCartridges`, the More sheet's **Cartridges** card (`phone-cartridges`, PLAN 34a-10b), above Add-ons: the shared `CartridgesPanel` with 44 px touch targets, always shown, so a cartridge can be switched on, its look picked, its dials moved and a file opened from the phone.
- `PhoneInkTitle.tsx`: `PhoneInkTitle`, the Title switch, Logo melt, Reveal logo, Show warning and Warn (PLAN 37x-10, 37x-11, 37x-12, 14r-7, 14r-8), on the More sheet and the remote's Controls.
- `PhoneVideoSignal.tsx`: `PhoneVideoSignal`, Analogue Video's four machines on the Looks sheet and the remote, each one's dials only while it is up (`disabled` when the remote is offline, PLAN 59-19b, 54r-6i).
- `PhoneVideoLoop.tsx`: `PhoneVideoLoop`, Video Feedback's dials, Trap/Release button and camera tiller on the Looks sheet and the remote, the controls past the first only while the loop is up (`disabled` when the remote is offline, PLAN 59-19, 59-19c, 54r-6i).
- `PhoneTipOrTiller.tsx`: `PhoneTipOrTiller`, the Motion sheet's Tip pad (when Tilt is off) and, while Video Feedback is up, the camera tiller and Trap/Release button (PLAN 18a-13j, 59-19c).
- `PhoneMoire.tsx`: `PhoneMoire`, the moiré pack's sheets on the Looks sheet (the desk's lists, free on every plan, PLAN 45a).
- `PhoneKaleidoscope.tsx`: `PhoneKaleidoscope`, the mirror's Folds (Off, 2×–12× from `lib/kaleido.ts`), Kaleido Spin and Kaleido Zoom on the Looks sheet and the remote (`disabled` when the remote is offline, PLAN 59-34, 54r-6i).
- `PhoneClearFilm.tsx`: `PhoneClearFilm` (its settings `ClearFilmDials`), the Dye sheet's Clear Film, its dye, and Film Arms, Film Pulse and Film Stars, each shown while the one it needs is up (PLAN 59-60).
- `PhoneCutGels.tsx`: `PhoneCutGels`, Cut Gels on the Looks sheet and the remote: the pieces, how much of them, and their dials once they are down (`disabled` when the remote is offline, PLAN 59-20, 54r-6i).
- `PhoneLookBuild.tsx`: `PhoneLookBuild`, Build a look on the Looks sheet and the remote: the sheet's own pickers (`settings/LookBuildPickers.tsx`) at thumb size behind one row (`disabled` switches off the pickers when the remote is offline while the fold stays openable, PLAN 59-54, 54r-6i).
- `PhoneSlitScan.tsx`: `PhoneSlitScan`, the slit-scan camera, the same way (`disabled` when the remote is offline, PLAN 59-20, 54r-6i).
- `PhoneLens.tsx`: `PhoneLens`, the Lens Type picker and its dials (`f-number`, `Distortion`, `Dispersion`, `Prism Turn`, `Shutter`) on the Looks sheet (PLAN 31f-4).
- `PhoneLookControls.tsx`: `PhoneLookControls`, the Looks sheet's collapsed "Look controls" fold (Lamp Ground, Moiré, Two Projectors, Projector Focus, Lens Type, Dye Index Boost, Relief / 3D, Domain Size, Drop Light, Heat, Ben-Day Dots, Reaction, Night, Clock Glow, PLAN 55-3, 29f, 62-3, 62-5).
- `PhoneFavorites.tsx`: starring looks on the phone (PLAN 14z-7). `FavPickToggle` (`phone-fav-pick`, drawn by `PhoneLookControls` above the looks: "Star looks" / "Done") turns on a starring mode held in this module; `FavMark` (a child of each look's chip in `PhoneStage`) is a starred look's small star (`phone-fav-mark-<id>`) and, in the mode, a button over the whole chip (`phone-fav-<id>`) that stars instead of sending the look. Closing the sheet ends the mode.
- `PhoneUi.tsx`: `PhoneSheet`, `PhoneSheetStop`, `SectionLabel`, `Tile`, `pinSlider`, shared phone sheet primitives.
- `PhoneBackup.tsx`: `PhoneBackup`, the More sheet's Backup: Back up everything and Restore…, the desk's Set menu's two through the same `lib/showKit.ts` functions, no props (PLAN 54n-2; `npm run showkitapp`); a restore short of songs holds the page until it is read (54n-2e, `npm run restoresongs`), and a backup short of songs says so in red (54n-2h, `npm run backupsongs`).
- `PhoneRecordExtras.tsx`: `PhoneRecordExtras`, the More › Record sheet's Sound in the video, Quality, Frame rate, Format and saved Takes (Replay, Stop and delete) through `app/recordNow.ts` (`useRecordNow`, `askRecord`, PLAN 44k-11a).
- `TurnPhoneNote.tsx`: `TurnPhoneNote`, warns when a phone is held sideways with Portrait 9:16 selected (`phone-record-turn`, `play-record-turn`), using `lib/clipFrame.ts` (`phoneTurnNote`, PLAN 34f-4).
- `PhoneSoundEar.tsx`: `PhoneSoundEar`, the Sound sheet's Song Detection, Listen (with Title, Artist and Name it) and Recalibrate room through `app/earNow.ts` (`useEarNow`, `askEar`, PLAN 44k-10b).
- `PhoneSaveForm.tsx`: `PhoneSaveForm`, shared mobile save form for `PhoneStage` and `PhonePlay` (overwrite, description, song binding, duplicate warning).
- `PhoneRockStyle.tsx`: `PhoneRockStyle`, how the hand rocks the dish (Rock, Sway, Swirl) and how far the pool deepens under it (Rock Depth, PLAN 57-30f) on the Motion sheet, under Slosh (PLAN 57-30).
- `PhoneShaker.tsx`: `PhoneShaker`, the dish on a speaker on the phone's Sound sheet (Shaker, Shake, Second Tone, Second Shake, Rock, Wave Strength, Music Shake and Music Pitch, PLAN 48f, 48f-4, 48f-5).
- `PhonePatches.tsx`: `PhonePatches`, every patch cord on the active look on the phone's Sound sheet (Depth, plus Size, Spot for a hand with no area, and Volume for hands; PLAN 38x-6, 57-24).
- `PhoneVortex.tsx`: `PhoneVortex`, the Vortex Rings on the phone's Sound sheet while the look has them on (Fire, Hold, Edge, Ring Speed, Collision Angle, Spin Light, Ring Dye A and B; PLAN 56-1b).
- `PhoneSoapStretch.tsx`: `PhoneSoapStretch`, Film Stretch on the phone's Sound sheet while a soap film is up, through the same mixer setting as the desk (PLAN 53-20e).
- `RemoteThinGap.tsx`: `RemoteThinGap`, the remote control's thin-gap rheology, marbling, active nematic, and wind sliders (`gapThickness`, `shearThinning`, `shearThickening`, `oddViscosity`, `oilPartition`, `stickSlip`, `activeNematic`, `wind`, `windFlutter`) shown while Thin Gap is on, plus the real-physics 3D optics (`ssfrDroplets`, `photonCaustics`, `subsurfaceGlow`) and GPU Living Matter (`particleTracers`, `physarum`, `dlaGrowth`) sliders (PLAN 34a-15, 34a-17, 34a-18, 34a-20, 34a-21).
- `PhoneTabsBody.tsx`: `PhoneTabsBody`, `PhoneTabs`, `PhoneSheetKey`, `PhoneOwnDeskData`, `PhoneOwnHost`, the desk's tabs stack inside More › Tabs (draws desk-own panels in place via `PhoneOwnPanels.tsx`, PLAN 8-tabs-b).
- `PhoneOwnPanels.tsx`: `renderPhoneOwnPanel`, `PhoneOwnDeskData`, `PhoneOwnHost`, touch-sized in-place bodies for the desk's own panels (`bottles`, `dyes`, `tools`, `cues`, `rides`, `recipe`, `score`, `mixer`) inside More › Tabs, sharing desk libs and components (PLAN 8-tabs-b).
- `PhoneStatusStrip.tsx`: `PhoneStatusStrip`, `PhoneStatusStripProps` — compact fixed status strip inside `PhoneDock` and `PhonePlay` tray mirroring the desk's five slots (PLAN 54i-11), led by `phone-slot-air` while the Live Show streams (PLAN 55-2); the ear shows its state word only.
- `PhoneStage.tsx`: the stage. Its microscope opens the Macro Zoom (`onZoom(zoom)`, the slider's value; it was the closeup's on/off until PLAN QA-32c).
- `PhonePads.tsx`: `PhonePads`, the APC40's four pad layouts on Motion → Pads (PLAN 30c, 51c-5) and the remote's Motion › Pads (`door`, `disabled`, PLAN 30c-1): liquid pads held while a finger is on them, through lib/padDoor.ts (or a passed `PadDoor`) into the same holds as the controller's; Projectors shows its Decks pad read-only (Decks and the crossfade are played on Mix).
- `TvLink.tsx`: the `?tvlink` page: sign in, then type the code a TV shows, to link it to the account's Home or Pro (PLAN 12-tv-signin). `main.tsx` routes it before the show, like the remote; it loads no engine.
- `PhoneTvEar.tsx`: `PhoneTvEar`, the `?tvear` page (phone apps, or when `window.__tvNear` is set): finds ChromaGlass TVs on the home Wi-Fi, listens natively in the phone apps (`ios/App/App/TvEar.swift`, `ios/App/App/TvNear.swift`, `android/app/src/main/java/app/chromaglass/TvEar.java`, `android/app/src/main/java/app/chromaglass/TvEarService.java`, `android/app/src/main/java/app/chromaglass/TvNearPlugin.java`) so listening continues with the screen off and never keeps the screen awake (falling back to `lib/tvEarListen.ts` when a test seam provides no native listener), keeps the optional 10-second room calibration (`lib/tvRoomCalib.ts`) for whichever ear listens: the saved profile goes to the native listener with `listen`, is taken away for a calibration run and the run's own given after (`setNativeCalibration`), the run is made of the unshaped `raw` reading beside each native `level`, and a run that gathered no reading saves nothing and says so (`tv-ear-calib-empty`); supports one-tap calibration sync to a linked receiver, and lets a person pick the look and the TV's `songs`, `facts`, `lamp` and optional `night` warm-gel settings (`lib/tvNear.ts`, `lib/nightLamp.ts`). `main.tsx` routes it before the show; it loads no engine and shows no liquid controls, prices or account UI.
- `GuestPad.tsx`: the `?guest=1` page (PLAN 14m-guest): a guest's phone or tablet as a hand on the plate, Drop, Blow and Stir with the palette's dyes, on the guest key alone. `main.tsx` routes it before the show, like the remote; it loads no engine. The show's own side, the remote's Guests card and kill, is `../GuestsControls.tsx`.

## Checks

`npm run phone` (with `PW_WEBGPU=1` for the fingers) and `npm run layout`. The mixer on the phone: `mixer`, `rowfade`, `remotemix`. Your own video (the dye sheet's row): `myvideo`. Feedback: `feedbackpane`, `feedback-worker`. Areas and cords: `areacords`. Linking a TV: `tvcode` (the Worker's routes and `lib/tvCode.ts`'s code format).
