# src/lib

Plain TypeScript shared by the app, the lab and the node harnesses. No components.

## Start here

- `startHints.ts`: `startHintsWanted`, whether this start draws the how-to-press hints (the phone's gesture lines, the desk's three lines): a person's first `START_HINTS` starts, by the larger of the page's stored count and the native app's (`startsBefore`, counted in Swift by StartCount.swift under mac/), once a page load. `countStart` is the rule on a store handed to it (`npm run starthints`).
- `platform.ts`: `detectTier`, `GpuClass`, `QualityRung`; `sizeCanvas` sizes a plate's canvas for a rung and keeps its wall's pixels, `wallPixelsOf(canvas)` reads them (the window at the screen's ratio, or the stage, whatever the rung; NDI Out sends at that size, PLAN 13.3-8) and `wallPixelsFor` is the same rule, pure. `ladderTopDpr(rungs)` is the ladder's highest dpr (at least 1): the plate draws at it when Auto is not governing, so a fixed quality on a Retina screen keeps its pixels; `EngineStatus.fullDpr` reports it, and the readout adds `· N% pixels` below it (47p-7c-2n-c).
- `lookFade.ts`: `lookOf`, `lookStep`: changing look without a cut.
- `audioData.ts`: `AudioData`, the ear's reading as the plate reads it (PLAN 50d-5d): moved from `hooks/useAudioAnalyzer.ts`, which re-exports it, so the engine's state can hold one.
- `vortexPair.ts`: a vortex pair, the slice of a smoke ring (PLAN 56-1a): `VortexPair`, `pairVelocity` (two Lamb–Oseen cores as a windowed stream function, free of divergence), `layPair` (each cell's velocity to a caller's deltas), `pairSpeed`, `gammaFor`, `velocityPerPlateSecond`, `aimInward`, `expint1`, `WINDOW_IN`, `WINDOW_OUT`. Pure; `sim/ringsLay.ts` lays it on the plate and `npm run rings` measures it.
- `vortexFilaments.ts`: two smoke rings in three dimensions as vortex filaments (PLAN 56-1b): `Ring`, `Rings`, `RingsSetup`, `MAX_POINTS`, `makeRings`, `stepRings(st, dt, nu, dye)` (Biot–Savart over straight segments with a Gaussian core, RK2, a²L kept plus 4νΔt, re-laid at the core's spacing), `ringsField`, `ringLength`, `ringsGap`, `ringRadius`, `ringCentreZ`, `ringSpin` (the core's spin against the start's), `seedRingDye`, `saffmanSpeed` (the lone ring's speed it is held to). Pure; `sim/vortexRingsLayer.ts` runs it and `npm run vortexrings` measures it.
- `lumia.ts`: the Lumia row's machine (PLAN 59-36), pure: `LUMIA_SHEETS` (the three sheets of bent metal), `LUMIA_LAMP`, `LUMIA_SEGMENTS`, `LUMIA_RATE`, `LUMIA_LEVEL`, and `lumiaRay` (where one ray lands), which the shader is built from and held to (`npm run lumia`).
- `cutGels.ts`: pieces of gel and card on the glass as numbers (PLAN 59-20): `CutSettings`, `CUT_DEFAULTS`, `CUT_KINDS`, `VALID_CUT_KINDS`, `gelsOn`, `fillGels(out, uniforms, settings, turn, width, height, physical)` (a frame's pieces, laid out to the frame it is given), `move` (a slide that lands and rests), `carried` (how far off the glass a hand holds a piece on the way), `blendKind` (a kind and its amount through a look fade or a stage's glide) and `blendGels`, `CUT_PACE`, and the shapes' numbers. No DOM, no GPU; `npm run cutgels`.
- `slitScan.ts`: the slit-scan camera's settings (PLAN 59-20): `SlitSettings`, `SLIT_DEFAULTS`, `SLIT_SHAPES`, `VALID_SLIT_SHAPES`, `slitOn`, `blendSlit`; and the lamp behind the slit (59-46), a flash lamp that fires only fully charged so no drum part can flash it more than two and a half times a second: `stepSlitLamp`, `SlitLamp`, `SLIT_LAMP_READY`, `SLIT_RECHARGE`, `SLIT_CREEP`, with the snare's gel `SLIT_GEL` and `SLIT_GEL_SPAN`. The camera itself is `gpu/slitScan.ts`.
- `videoLoopPlay.ts`: video feedback's live controls as pure math (PLAN 59-19c): `LOOP_TRAP_THRESHOLD`, `LOOP_TRAP_KEY`, `isLoopTrapped`, `trapPatch`, `tillerRead`, `tillerDot`, `tillerMoved`, `tillerKeyPatch`, `tillerReadout`, `TILLER_NEUTRAL`, `TILLER_DEAD`, `TILLER_ZOOM_*`, `TILLER_TURN_*`. No DOM, no GPU.
- `alcohol.ts`: alcohol's surface physics (PLAN 42n-1), pure: `alcoholSigma` (the measured ethanol–water tension, by mass share from `massShare`), Henry's law and the vapour ceiling (`ALCOHOL_PARTITION`, `ALCOHOL_VAPOUR_CAP`), the air's mass transfer `airTransfer`, a Blow's jet speed `breathAir`, `surfaceTransfer` (the faster of the room and the jet) and `evaporate` (a column's share after some seconds). `gpu/wgsl/fluid/alcohol.ts` runs the same law and `npm run alcohol` holds the two equal.
- `rheology.ts`: a liquid that thins the faster it is sheared (PLAN 53-17), pure: `carreau(rate, n, floor)` (Carreau's law as the share of the rest viscosity left), `carreauIndex(dial)` (n = 1 − 0.9 × dial), `shearPower`, `shearScale` (what the thin gap's kernel is handed), `SHEAR_TIME_S`, `SHEAR_INDEX_LEAST`, `SHEAR_WALL`, `SHEAR_SETTLE_S`. `gpu/wgsl/thinShear.ts` runs the same law and `npm run shearthin` holds the two equal per cell.
- `vortexHold.ts`: `VORTEX_ON_HOLD`, the one switch that keeps the Vortex Rings look, its controls and the Rings tool out of the app while it is on hold (PLAN 56-1k).
- `lavaHold.ts`: `LAVA_ON_HOLD`, the one switch that keeps Lava Lamp and the looks made from it out of every list a show reaches while it is on hold (PLAN 54r-1n-n): `LAVA_HELD` (each held id and its stand-in), `HELD_PRESETS` (where the lab still finds them), `holdLooks`, `heldStandIn`; a page opened with `?hold=0` lays them.
- `ringsFire.ts`: Fire Rings from a MIDI pad, the remote or a button, read once by the frame (`askRingsFire`, `takeRingsFire`).
- `padCaption.ts`: `padCaption(text)` and `softBreaks(word)`, a pad's name with soft hyphens at its syllables, so a long name takes a second line whole at the phone's 12 px floor instead of an ellipsis (PLAN 55-47d; `npm run fingertargets` measures it in the swatch).
- `logoReveal.ts`: the Logo Reveal (PLAN 37x-12): a loaded logo split into inks a dark plate shows (`logoRevealInks`), poured on a thick pad, held a number of beats and let go on a kick by rods drawn through it (`logoRevealRods`, `RevealRod`, the `LOGO_REVEAL_*` constants); the frame side `newLogoRevealRun`, `queueLogoReveal` (its last argument `keep`: held until the next look, not a count, PLAN 37x-12d), `stepLogoReveal` (its target's optional `fingerDrag`; its last argument the look playing, a `RevealLook`, which `nextLook` compares with the look at the pour) and `endLogoReveal` (a cut's: the plate laid fresh takes the logo with it), and the press `askLogoReveal`, `takeLogoReveal`, with `carryLogoReveal(carry)` (PLAN 37x-12e): while a carrier is registered a press goes to it and is not kept here, so the plate's proxy sends an engine in another thread the command `logoReveal`.
- `logoMelt.ts`'s logo, since 37x-12e: a `LogoArt` is a `source` a canvas can draw or null, its `aspect`, and optional `pixels` (`LogoPixels`, straight-alpha RGBA rows) for an engine with no 2D canvas. `logoRaster(art, w, h, n, angle)` is the one read of a logo onto an n×n grid: by a canvas where it can be, from the pixels where not (within 4% of each other, `npm run logoreveal`), null with neither. `drawnLogo(art)` is the logo only if a canvas can draw it.
- `setList.ts`'s file (`SetListFile`) may carry a `show` block (`SetListShow`, today only `logoRevealKeep`, PLAN 37x-12e) for the room: `readSetListFile` keeps a boolean there, `writeSetListFile` writes none.
- `moments.ts`: the MIDI pad actions that are a moment (Fire Rings, Reveal Logo), fired from App()'s action switch (`askMoment`, a type guard, `Moment`).
- `padTarget.ts` (since 56-1a): `PAD_EXTRA_TOOLS` (Rings, and Stir bar since 47f), tools a pad may hold beyond the layouts' eight `PAD_TOOLS`; `PadTool` is both. Since 47f-5, `AMOUNT_TOOLS`, `AmountTool`, `AMOUNT_TOOL_LABELS`, `ACTIVE_AMOUNT_TOOLS` and `isAmountTool` widen `ToolAmountTarget.tool` beyond the pad tools to cover Magnet and Spin too (leaving out Rings while on hold).
- `sceneMap.ts`: the patch bay, `PATCH_TARGETS`, `cordReading`.
- `bayNumbers.ts`: the patch bay's numbers (PLAN 50c-7d-3, 50c-7d-3a): `readBayNums` and `BAY_NUMS` (a setting cord's depth, gain and gate numbers read once by its place), `LiveCord`, and `PictureFold` (`ride`, `rideLayer`, `indexOf`, `valAt`, `writes`, `write`: the picture's and each layer's fold on numbers, each setting written once). Only `sceneMap.ts` imports it.
- `audioFeatures.ts`: named bands and onsets, `SOUND_SOURCES`; it re-exports `analyserEmulator`.
- `pulseEar.ts`: the beat whatever plays it (`PulseEar`), owned by the ear: the kick where a kick keeps time, the band's whole-range attack (SuperFlux) where none does, entrained to the band's period so a melody note between beats is not the beat; it is the reading's `beat`. `hitSource.ts`'s `beatAt(reading)` is the time of the last beat, `beat ?? onsets.kick`, for the beat clock and Kick hit.
- `checkHooks.ts`: every `window.chromaglass*` and `window.__cg*` name the app and the checks share.

## Contracts

- Never imports `components/`, `app/`, `sim/`. From `hooks/` only the type `AudioData` (`sceneMap`, `songTrack`); from `gpu/` only `MAGNET_RADIUS` (`magnetSize`). Otherwise `src/types` and `src/constants`.
- `src/gpu` imports a handful from here (dye, turntable, slosh, rimMask, deltaRows, crashLog and others), and its `wgsl/` only number-only ones (turntable, dye, liquidProps, ouzo, garden, handSolid, filmTable, optics, polar, polarDish); `sim/` and `hooks/` import many.
- `useSignedIn`, `cloudSyncApp` and `accountShows` export React hooks; `songMapWorker` and `hearAheadWorker` are Web Worker entries (`hearAheadWorker` exports `analyseSongAheadWorker`).
- `licenseKey` and `cloudSync` are the device's half of `server/license-key.js` and `server/cloud-sync.js`; `remoteProtocol` is the wire `server/remote-server.js` relays (its `assistant` role and messages since PLAN 44b; its `tv` role, `tv-join`, `tv-leave`, `tv-show`, `tv-signal` and `TvSignal` since PLAN 12-tv; the hello's `pair`, `tv-code`, `tv-pairing`, `tv-allow`, `tv-refuse`, `tv-forget`, `tv-key` and the pairing `denied` reasons since 12-tv-2; the phone controller's `RemoteState.setList` and `RemoteState.songs`, and `cue-set-item`, `song-run`, `song-stop` and `song-follow`, since PLAN 12-ctl-1; incremental `state` deltas and version numbers `RemoteStateDelta`, `diffRemoteState` (a delta, null for no change, or `'full'` when a key went away, which a delta cannot say), `applyRemoteState`, `foldRemoteState` and `HeldRemoteState` (the phone's fold of one message, pure, so it runs outside React), a phone's `resync` the relay answers from its copy, `assistants` count since PLAN 46p, and `spray`, `splatter`, `pour`, `streak`, `magnet` pad gestures since PLAN 55-8). `liveShow` exports `startSavedLive(test, only?)`, the panel's Go to the saved destinations (or just the named ones, PLAN 44j), for the assistant's Full mode, and `pickSaved`, `setupOf`, `useLiveSetup`, `readLiveSetup`, `subscribeLiveSetup`, `refreshLiveSetup` and the `LiveSetup` types: the saved destinations by name with whether a key is kept, never an address or a key, and how the last stream ended (44j). Since 37x-4h `liveOptionsFor` and `needKbps` take the last stream's `LiveUpload` (optional; `liveOptionsFor` now sets each encode's `videoBitrate` from liveRate), `LiveUpload` gains `saturatedAt`, `DEFAULT_FORMAT` is 1080p60, and `AUDIO_KBPS` and `HEADROOM` are liveRate's, re-exported. `remoteProtocol`'s state carries it as `liveSetup`, each destination's health under `live.destinations`, and the sound source as `sound`; its messages gain `assistant-live`'s `names` and `assistant-sound`. Since PLAN 44k-12 `sound` carries `input` and `inputs` (the microphone's inputs by name), and `assistant-sound` a `device` and an `answer`. Since PLAN 44k-13 the state carries `media` (the `MediaNow` type: the film, the pour, the room camera, the mark, the cameras by name, the cartoon shelf), and the messages gain `assistant-media`. `padPicture` exports `wantStill`, `padStillWidth`, `PAD_STILL_MAX_WIDTH`, `PAD_STILL_MAX_CHARS` and `PAD_STILL_WAIT_MS` (the assistant's one 1280 still, PLAN 44c-4); `songShows` exports the `pour` action, `parseSongAction`, `pourGesture`, `SONG_SHOW_TICK_MS`, `aheadMoments`, `last-beat` and `beatsAhead` (PLAN 44f, 17c). `hearAhead` exports `analyseSongAhead`, `songLoudness`, `setPosition` and `readSongTags` (PLAN 17a–17f). `pourText` exports `parsePourText` (a `pour-text` message read as untrusted), `pourTextRows` (typed words laid out as a title card) and the `POUR_TEXT_*` caps (PLAN 37x-10c), and since the ink was shelved (37x-10m) `typedCaption` (the phone's box read as a corner caption) and `rowsCaption` (a `pour-text` message's rows read back as one); `remoteProtocol` carries the message. `liveShow` exports `setLiveAudio(stream)`, which moves a stream on air to the show's new sound source (useAudioAnalyzer calls it on every change; `LiveEncoder.setAudio`, and `LiveState` gains `audioSwitches` and `audioResampled`, PLAN 37x-4f-2). `remoteProtocol` carries `song-title` (PLAN 37x-10j). Since PLAN 44k-6 to 44k-8 its state carries `bench`, `tempo`, and `sequencer.sequences` and `selectedId`; its messages gain `assistant-tempo`, `assistant-link` and `assistant-seq`. Since PLAN 44k-15 its state carries `projector` (`ProjectorNow`: the cast and the wall) and its messages gain `assistant-projector`. Since PLAN 44k-16 and 44k-17 its state carries `desk` (`DeskNow`, `DeskPanelNow`: the tabs and their panels, the pins, the palette lock, the hand, Ambient TV, the MIDI activity overlay) and its messages gain `assistant-desk`. Since PLAN 44k-3 and 44k-5 its state carries `set` (the items numbered from 1, the one armed, the fade) and `songShows` (Follow songs, the show running and the playing song's, every show in brief); its messages gain `assistant-set`, `assistant-songs` and `assistant-answer`, and `song-action` an `answer`. Since PLAN 8e-1 and 28h-5 `RemoteAction` adds `wall-test`, `RemoteState` adds `score` (`RemoteScore`, `RemoteScoreMap`) and `scorePosition`, and `RemoteMessage` adds `song-score` (nudges, cue pin, cue remove) and `song-hear-again` (PLAN 28h-11). Since PLAN 30c-1 `RemoteMessage` adds `pad-hold` (`PadHoldMessage`, `parsePadHold`) for the remote's `PhonePads` grid. Since PLAN 34e `RemoteScoreMap` adds optional `automationLanes` and `RemoteMessage` adds `song-lane` (`do: 'toggle'`, `laneId`, `enabled`).

## Files

About 160 files, grouped; a name is its file.

Fluid physics is in [README.fluid.md](README.fluid.md), rendering, projector and recording in
[README.render.md](README.render.md), and the show modules in [README.show.md](README.show.md);
`npm run readmes` reads all three with this file.

**Sound.**
analyserEmulator: offline analyser.
audioCalibration: room trim.
slidingMedian: `SortedWindow`, a window kept in order so its median and MAD are reads (the onset detectors' thresholds, PLAN 54i-3c; `npm run eargc`).
audioFeatures: bands, onsets (`new AudioFeatures({ lag })`: flux that many frames back, for the ear on the audio clock; 1 by default, PLAN 54i-3).
audioFeaturesBins: single-pass ear bin layout, 15-frame kept-order median cache, and pure spectral helpers for `audioFeatures` (`LN10_10`, `binsFor`, `spectralCentroid`, `spectralCentroidInto`, `maxHarmonicSum`, `fillDbAndPeak`, `MedianSpectrum15`, `RegionBinLayout`, `RangeBank`, PLAN 54i-3e, 46j-5).
barGrid: strong beats (`tell` takes Link's bar).
beatClock: beats ahead (and `plate`, the kick it decided held for the plate's next step).
plateKick: a kick held until the plate steps (`PlateKick`: `decide`, `take` once a frame, `meant` the beat it falls on for the accent, `counts` taken/let go/stalls; `KICK_OWED_MS`, PLAN 30a-3; `npm run platekick`).
chroma: note classes.
earClock: hidden-window ear.
earSides: a stereo input as both ears hear it, the mean or the louder side (`SideBalance`, `connectSides(ctx, source)` with one-channel `output` and `listen(dt)`, `EarSides`; PLAN 14g-1a; `npm run earsides`). earHop, earHopReader, earWorklet, earWorkletNode, earWorkletReadings: the ear on the audio clock (PLAN 54i-3): `earHop` the 5 ms hop and lag, `EarHopReader` the worklet's loop (a reading every hop), `earWorklet` the AudioWorkletProcessor (a Vite `?worker&url` bundle), `EarWorklet.start` / `live` / `stop` the node and `lend(port)`, a second port the worklet posts each reading to (PLAN 50d-5e-6: an engine in a worker), `EarWorkletReadings` the page's clock offset and the hits between reads (`receive`, `takeOrHold`, `toPage`; `npm run onsettime`; the worker runs the same on its port). `earHop` also has `EarWorkletOrder` (stop, lend, room), `EarWorkletMessage.room` and `EAR_WORKLET_STALE_S` (re-exported by `earWorkletNode`).
evolution: per-track seed, and `manualIdentity` (a song named by hand; automatic naming is in `archive/song-id/`).
fft: FFT.
followedPlace: place in song (`showSure(follow, map)`, whether a song show's section cues may fire: the follower's `sure`, held until its first lock, free on a map with no harmony; PLAN 28g-7a; `npm run songs`).
handSounds: operator's clicks.
harmony: timbre and harmony as 0..1 cord sources (`HarmonyEar`, `timbreFromHz`, `chordChromaFromDb`, `majorMinorOf`, `TIMBRE_LOW_HZ`, `TIMBRE_HIGH_HZ`, PLAN 48r). hearAhead, hearAheadWorker: analyse a song ahead (hits, beat grid, sections, BS.1770 loudness, tags, set position).
hitSource: hits, pitch, note class, timbre and harmony for patches (`HitSource`, `HIT_FEATURES`, `HIT_FEATURE_LABELS`, PLAN 28f, 25i, 48r).
pulseEar: the beat without a kick drum.
lyrics: LRCLIB.
melodyWalk: the melody across the plate (`melodyPlace(pitch, line)`).
musicDb: IndexedDB (`deleteSongMap`, `deleteFingerprint`, `matchingSongIsrcs`, `hasSongMemory`, `forgetSongMemory`, PLAN 28h-11).
musicLibrary: shipped music.
musicTypes: types.
noteVoices: MIDI notes as voices on the plate (`makeNoteVoices`, `voiceOn`, `voiceOff`, `voicePour`, `noteSource`, `VOICE_DEFAULTS`, PLAN 24.3).
phrasing: breaths.
pitchFine: melody and sub-bin fundamental pitch (`finePitch`, `finePitchInto`, `subBinPitch`, `subBinPitchInto`, `MELODY_LOW_HZ`, PLAN 24.3-place, 48f-4, 46j-5).
plateDrone: plate as band.
simulatedMusic: fake band.
songBoundary: song ends.
songFollow: live follow. songMap, songMapAnalysis, songMapWorker: song maps (`generateSongMap` takes the recording's lead into the song).
songMapLead: a first listen's map moved to the song's seconds (`songSecAt`, `shiftSongMap`; PLAN 28h-9).
songRef: song match.
songScore: timeline (`scoreStages`, `ScoreStage` for a sequence's stages against the sections, PLAN 28h-4).
songShape: builds, drops.
songTrack: render's ear.
soundLevels: levels.
systemTap: Mac System audio (`NativePcmTap`'s listener takes a third argument, `channels`: 2 means left and right in turn, so a take made in the native app plays in stereo; PLAN 13-native-3b; and a fourth, `PcmStamp` `{host, wall}`, when the tap heard its first frame, PLAN 54i-13a; re-exports `tapTimeOf`, PLAN 54i-16b).
tapClock: when the tap heard what the context plays (`makeHeardClock`, `HeardClock` `scheduled`/`heardAt`, `scheduled` taking the packet's playback rate as a fourth argument, PLAN 54i-13e, `TAP_CLOCK_PIECES`, `bindHeardClock`, `heardClockOf`, `EarPortMaker`; PLAN 54i-13a; `npm run enginehop -- --lane-only`).
tapLead: how far ahead the tap's play queue is kept (`makeTapLead`, `TapLead` `place`/`nextTime`/`stats`, `TapLeadStats` (with `clockStep`, the context clock's step seen), `TapLeadPlacement`, `LEAD_FLOOR_S`, `LEAD_WINDOW_S`, `LEAD_FIRST_WINDOW_S`, `LEAD_START_S`, `LEAD_DROP_MARGIN_S`, `LEAD_DEADBAND_S`, `LEAD_SQUEEZE`; systemTap's stats carry `lead`; PLAN 54i-13e; `npm run taplead`).
tapTime: the Mac tap's host clock (ns) on the AudioContext's (s), from `PcmStamp`, arrival time and `ctx.getOutputTimestamp()` (`makeTapTime`, `TapTime`, `TapTimeFit`, `TapTimeOptions`, `TAP_TIME_REFIT_MS`, `TAP_TIME_WINDOW_MS`, `bindTapTime`, `tapTimeOf`; PLAN 54i-16b; `npm run taptime`).
systemHeard: what the Mac app's system tap has delivered, and the notice when it is only silence (`readSystemHeard`, `systemHeardNotice`, `systemHeardWords`, `SILENT_AFTER_SEC`; PLAN 13-native-3a; `npm run systemheard`).
tempo: tempo sources.
tempoPace: speed to tempo.

**Desk and phone helpers.**
guests: who is playing as a guest, for the desk's and the remote's rows (`putGuests`, called by `useRemoteLink` alone; `useGuests`, `setGuests`, `setGuestPlate`, `guestHref`; 14m-guest).
midiAutoSetup: MIDI ports in the native app (`midiAutoSetup`, `MidiAutoSetup`, `MIDI_AUTO_MARK`; `heldBindings` counts an unreadable stored map as held; `npm run midiautosetup`).
layerSwatch: a layer's mean dye as a swatch for the layer report (`rgbToHex`, normalised by its brightest channel).
controlHelp: hover text and Clear Film ground note (`clearFilmGroundNote`).
deskLayout: layouts (`panelSearchText` indexes `PANELS` for `⌘K` and `⌘P`; `snapshotPanelSpot`, `restoreClosedPanel` for panel close Undo, 49a).
deskPins: pinnable faders (`PIN_RANGE`; a widened dial's `wanderSpan` is the old width Evolve still wanders by).
panelLearnable: the panel's sliders a hand rides, as MIDI learns them (`PANEL_LEARNABLE`, spread into midi's `LEARNABLE_SETTINGS`; `DIFFUSION_CEILING`, passed on by `deskPins.ts`; 35c-9).
settingGate: `settingDisabledReason(key, settings, { backLook })` (a child control greyed with its parent's name while the parent is off and uncorded; shared by Desk and Settings/Phone; `npm run settinggate`).
deskTabs: tabs, `HomeSpot`, `performHome`, `homeInsertIndex`, `isOffPerformHome`, `snapToPerformHome`, `homeGhostsForLayout` (Perform home spots and ghost targets for edit mode and drag snapping, 55-44), `restoreTab` (a deleted tab back at its place, for the assistant's Undo, 44k-17), and `mergeStoredTabs`, the first meeting of two devices' tab lists (cloud sync, 8-tabs-a).
knobDrag: knob drag.
phone: phone layout (`wantsPhoneLayout`, `PHONE_SHORT_SIDE`), tilt.
pointerPlate: where a hand on the screen lands on the plate (`pointerOnPlate`, `unwarpProjectorUv`, `ProjectorLensMap`, inverting the projector lens's distortion for pointer, fingers and the remote's wall points, 8-draw-d), and the edge band that carries a pouring hand onto the dish past the picture (`reachAxis`, `reachOf`, `PLATE_SPAN`, `REACH_BAND`, `REACH_PAST`, `REACH_EASE`, `RIM_KEEP`; 18a-18).
playGesture: Play's fingers (`Finger.dragMs`, the drag by its events' own stamps, so a hold read late is still a streak; `playHand(…, most)` reads two, three and four fingers as the plate's chords, Finger, Blow and Press, 13-native-touch-d).
qr: QR code.
readout: value text (`readSetting`, `hasUnit`, `fadeBarsLabel`, `readEngineStatus`).
settingsMap: settings map.
shortcuts: keyboard bindings (`SHOW_SHORTCUTS`, `DESK_SHORTCUTS`, `SHORTCUT_KBD`, `matchesShortcut`) shared by the key handlers, `⌘K` and the `?` shortcut sheet. slideTray, strobeRing, tapeReels, vuMeter: dials. tipDelay, titleTips: tips.
tipPad: the Tip pad's arithmetic (a drag as Gravity and Tilt Direction, `padTilt`, `tipGrab`, `tipLetGo`).
handTilt: the flat plate tipped by a hand, the remote phone's tilt and the two Tilt knobs eased and turned into each plate's dish, for the frame loop (`stepHandTilt`, `tipPlate`, `TippedPlate`, `makeHandTilt`, `levelHandTilt`, `knobTip`, `KNOB_ROCK` (a full knob's rock, 2, Plate Rock's strong swing, 18a-13n), `KNOB_REACH`, `PHONE_ROCK`, `PHONE_X`, `PHONE_Y`, `REST_X`, `REST_Y` (Evolve's tip of a resting dish, joined to the phone's, 12-tv-loops-5g), `TILT_DEAD`, `TILT_FOLLOW`, 18a-13m).
toolAmount: per-tool amount. Also `filmCapture.ts` (`captureFilmWindow`, `captureFilmCamera`; in the Mac app the window comes from `filmAppWindow.ts`, `appFilmWindow()`, `openAppFilmWindow(app, onEnded)` and `FILM_WINDOW_ROUTE`, the app's own picker read back as a canvas stream, 13-native-3e) and in `remoteProtocol.ts`: `'undo-reset'` (`RemoteAction`) and `RemoteState.undo` (49a).

**Accounts and licence.**
accountLicense: account key.
accountShows: shows directory.
authFlag: signed-in cache. cloudSync, cloudSyncApp: Pro sync.
firebaseAuth: sign-in (Google, Apple, email; `isApplePrivateRelay`; `takeProviderCredential` and `signInWithHandedCredential`, the Mac app's hand-off, PLAN 23.17f).
macSignInHandoff: both ends of that hand-off (`sendHandoff` in the browser, `startHandoffWatch`/`stopHandoffWatch`/`onHandoff` in the app's window; server half `server/signin-handoff.js`).
licenseKey: key check.
macSeat: Mac seats.
tierGates: tier gates (and `canUseMoirePack`, `hasLicensePack`, `isPackLocked`, the art packs; `getActiveLicenseInfo` returns the key's `packs`).
checkoutLinks: the store's buy links (`CHECKOUT_MOIRE_URL` for the pack) and whether the store is open (`SALES_OPEN`, false since 2026-12-09: every Buy shows its price with `COMING_SOON` through components/BuyLink.tsx, PLAN 34a-9); tierGates re-exports `SALES_OPEN` and `COMING_SOON`. licenseKey also exports `normalizePacks` and `sameIdKeyWins` (which re-signed key replaces the held one).
useSignedIn: accounts on.

**Mac and iPhone bridges.**
appLink: the phone apps' link (iPhone and Android); `isAndroidApp()`, `SITE_SHOW_URL`, `openInChrome(url)` (the Android app's way out to Chrome when its WebView has no WebGPU, PLAN 12-ctl-3); `scanLaptopCode()`, `ScanOutcome`, `parseScannedCode(text)` (Scan on the Laptop remote form, the LaptopScan plugin in both shells, PLAN 12-ctl-2).
castProtocol: casting (its state's `pictureDyes`, the picture palette's colours with the lock, PLAN 43d; `show-warning` cue for the wall, PLAN 14r-8).
dawBridge: the DAW bridge's wire constants (`DAW_SLOTS`, `DAW_PORT`, `DAW_PROTOCOL`), `CGPC` decoder (`decodeDawPcm`, `DawPcmFrame`), slot bindings (`dawSlotSource`, `dawSlotSettings`, `dawSlotNames`), status and instance types/labels (`DawBridgeInstance`, `DawBridgeStatus`, `dawShortInstance`, `dawInstanceLabel`), and AudioWorklet PCM tap (`startDawTap`, returning a `DawAudioTap` that owns its ring and resampler and takes frames through its own `feed`; useSoundSource holds it, useRemote feeds it) (PLAN 13.7a, 13.7b-hostfirst; the server's `dawBridge.js` relays).
macApp: Mac download; `openSignInInBrowser(code, provider)`, `newHandoffCode`, `handoffFromUrl` (the sign-in sent to the browser, PLAN 23.17f); `bringAppToFront` (the window forward when that sign-in lands) and `waitForAppToTake` (the browser tab asks whether the window took it, then closes itself), PLAN 23.17f-3; `macDrawsPlate()`, whether the Mac app's helper draws this page's plate (the app's engine door is on the window), which is when the page asks for no GPU of its own as it starts (PLAN 13-native-6c), and false again once the page has taken the plate back; `PLATE_TAKEN_BACK`, the window event the app fires at that take-back (spelled here once, components/plateMac re-exports it), and `onMacPlateBack(fn)`, told once at it (PLAN 13-native-9c-3).
engineAddress: `workerEngineAsked()`, whether the address asks for the wall's engine in a web worker (`?engine=worker`) and the browser can hand it a canvas; the plate's `engineInWorker` and the start's early GPU ask both read it, and under it too the page asks for no GPU as it starts (PLAN 13-native-6c-6).
oscOut: OSC out's switch, its target rule and what is remembered (PLAN 13.5-osc; the server's `osc.js` sends).
padPicture: remote's picture.
remoteProtocol: phone remote (`RemoteState.plateLost`, the page's word that the Mac app's Metal helper was lost, PLAN 13-native-6b-14j, shown on the remote by `RemoteChrome.tsx`'s `RemotePlateLost`).

**App infrastructure.**
appVersion: `APP_VERSION`, the release's name, and `SOLVER_BUILD`, the `src/gpu/**` build digest.
releaseChannel: which release channel this page came from, by the build's base path and host (`channelOf(base, hostname)`, `currentChannel()`, `ReleaseChannel`, `STABLE_URL`, `LATEST_URL`; PLAN 13-train-5).
basePath: `BASE`, the path this build is served under (`/` for Stable, `/latest/` for Latest), `at(path)`, a root path made relative to it, and `appPath(pathname)`, the location with it taken off, so routes read the same in either channel.
castBuild: `castBuildTag()`, this page's build as a projector window's hello states it, and `castBuildNote(mine, theirs)`, what to say about a window that is not the same build (PLAN 14k; `castbuild`).
bench: grid sweep.
checkHooks: the checks' `?debug` doors.
crashLog: black box (`beats()`, the frames drawn this load, which tells a mid-show GPU failure from a first run; `isComeback(e)` and `cameBackAfter(fatal)`, whether the plate came back after a stop, which word the crash button, 55-20; and `grabPlateFrame`, its frame door, which the look chips' thumbs read; `carryTo(send)` in the engine's worker and `carried(carry)` on the page, with `CrashCarry`, keep one log for both threads, each worker line tagged `via: 'worker'`, 50c-2c; `reportGpu()`, the report's GPU part, which on the worker path the page asks the worker for, given up after 2 s, 50c-2e).
feedback: Settings → Feedback's note and its send (PLAN 39a); feedbackScrub: what a note must not carry.
platform: where it runs (`EngineStatus.gpuPasses`, from gpuPasses).
gpuPasses: `framePasses`, `frameGpuMs`, `solverStepMs`, `stepsPerFrame`, `gpuPassTotal`, the GPU pass readout's arithmetic (`npm run passtimes`).
showPath: site paths (`SHOW_PATH`, `APP_WORDS`, `isLandingAddress`, and the profile sheet's `onProfilePath()`, `profileHref()`, `showHref()`, through the channel's base).
unhandled: exhaustive switch.
hypot: `hypot(x, y)`, a length without `Math.hypot`'s 80 bytes of garbage a call, for frame code (PLAN 46j).
landingMedia: the webpage's pictures and films, PLAN 34a-2 and 34a-3 (`LANDING_LOOKS` and the type `LandingLook`, the grid's cards; `LANDING_LOOK_SIZE`, `LANDING_LOOK_MAX_BYTES`; `LANDING_HERO`, the hero's silent loop in its wide and tall shapes; `LANDING_MUSIC`, the clip that plays to music and its credit), photographed by `npm run landinglooks` and held by `npm run landinghero`.

## Checks

`npm run quick`. Looks, set list: `desk`, `setlist`, `panel`. Areas: `areacords`, `plate`. Sound: `shelf`, `music`, `ears`, `renders`, `kicks`, `clicks`, `hearahead`. Patch bay: `soundcords`, `scene`. Mixer: `mixer`, `rowfade`, `remotemix`, `videolamp`. Projector: `map`, `beams`, `wallpattern`. Bridges: `applink`, `phonelink`. `governor`, `stepClock`: `rungs`, `cadence`. `roomStir`: `halfstep`. `crashLog`: `crash`. `feedback`, `feedbackScrub`: `feedback-worker`, `feedbackpane`. `deltaRows`: `frameuploads`. `videoFlow`: `videoflow`. `clipFrame`, `shareClip`: `clip`. `inkTitle`, `inkTitleRun`: `inktitle` and `inktitle -- --thin`. `logoMelt`: `logomelt`. `logoReveal`, `moments`: `logoreveal`. `showWarning`, `outputConfig`'s store: `showwarning`. `pointerPlate`: `edgepour`. `webmDuration`: `takeduration` (and `takeduration -- --browser`).
