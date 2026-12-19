# src/app: App()'s hooks

`App()` in `src/App.tsx` was one function of 577 statements until PLAN 19ai-8 moved its
domains here, each a run of App's statements moved whole and called where the run stood.
So App reads top to bottom as it did, and this list is in the order App calls them: a hook
reads only what is above it (its parameters) and gives back what App and the hooks below
use. Each file's header says what it is for; the reasons for each piece are in its
comments, which moved with it.

| Hook | What it holds |
|---|---|
| `useOutput` | the projector's geometry and grade, the wall's test card |
| `useTempo` | the beat clock's tempo source and the label the desk shows; publishes both to `tempoNow.ts` for the assistant |
| `useAmbientMode` | Ambient TV mode's switch |
| `useSoundState` | what the show listens to, as state |
| `useSongLine` | the song's shape, the bar and the heard tempo, for the status lines |
| `usePour` | an image or a film poured into the dish, and the one video loaded (`LoadedVideo`, `loaded`, `pourLoaded`, PLAN 14ag); a live picture poured by a clone of its stream (`pourStream`, `pourLive`, PLAN 14ag-9) |
| `useSoundSource` | changing what the show hears; the music player; the drone |
| `useBench` | the engine's status, Calibrate and the grid sweep (`?bench`) |
| `useToast` | the one-line notice and rich 8 s Undo toast (`ToastItem`, `showToast`, `clearToast`, `triggerToastAction`, PLAN 49a) |
| `usePlateUndo` | full solver + settings snapshot & 8 s Undo safety net for `clearPlate`, `drainPlate`, `luckyPlate`, `newPlate`, `randomLookPlate`, and panel-close Undo (`showPanelClosedUndo`), syncing `undoNotice` (`RemoteState.undo`) to the phone remote (PLAN 49a) |
| `useFilm` | the film that drives the plate: a file, a camera, a window; and `video`, the row of the input on the plate (the camera or window while one is on, else the video loaded) with its preview, where it shows and its pour (`VideoShelfProps`, PLAN 14ag, 14ag-9) |
| `useSceneSource` | the room camera as a sensor |
| `usePaletteLock` | the palette held across looks; since PLAN 43d also `paletteFromFile` (a picture or video file's colours as the palette, "From picture", the lock `PICTURE_LOCK`), `palettes` (the list the desk and the phone draw, the picture's last) and `pictureDyes` (sent to a projector with the lock) |
| `useLayerReport` | each layer's fill and colour, for the desk in Preview |
| `useLookDocument` | the open saved look (`docId`, `docDirty`) and save, overwrite and delete for the desk and phone |
| `useSetListState` | the set list, the armed look, the Go's fade; publishes them to `setNow.ts` for the assistant, and its fade and cancel |
| `usePhoneLayout` | phone or desks (the old narrow overlay and its `overlayUp` were deleted, PLAN 49c-2); Live or Preview |
| `useCleanScreenTouch` | two-finger tap return from clean screen on touch (PLAN 55-24) |
| `useWallLook` | Preview's copy for the wall, and Send to wall (accepts `blackoutGainRef` so rides never bypass blackout) |
| `useBlackout` | blackout as its own state beside the dimmer (`blackout`, `blackoutRef`, `blackoutGain`, `blackoutGainRef`, `fadeRef`, `toggleBlackout`, PLAN 55-25) |
| `useLookFades` | Go, Go now, the back plate, Revert; a stacked look's Go sends its back look in the same fade (and `stackOnLay` does the same, with no fade, for App's `applyPreset` laying a look at once), and a one-plate Go keeps the dish of a back look sent by hand (`lib/stackedLook`, takes `backLook`); sets `setNow.ts`'s Go door for the assistant; with Focus Dissolve up, a Go's look change waits inside the visualizer's `rack` (PLAN 51c); with Decks on and two projectors, a Go goes to the dark one, its dish there, the crossfade glided over and the racks from the visualizer's `deck` (`pinBack` keeps a lit back plate's look, PLAN 51c-2) |
| `useTimecode` | MIDI timecode, for the sequence |
| `useShowLibrary` | songs' shows, action sets, what a cloud sync reloads; Follow songs for the assistant (`songShowNow.ts`) |
| `useSetActions` | the set list's own edits and files; sets `editNow.ts`'s door for the owner's assistant (PLAN 44k-16a) |
| `useLucky` | Lucky (`triggerLucky`), protected by the 8 s Undo toast in `usePlateUndo` (PLAN 49a) |
| `useSongChangeFades` | a new song, a new look |
| `useLookLists` | the looks' swatches (`swatchOf`), the phone's grouped list and the set's cue items with each item's `lookId` (PLAN 34b-6) |
| `useLookThumbCapture` | photographs a saved look for its chip once, idle, six seconds after it goes up (`THUMB_AFTER_MS`, PLAN 34b-6) |
| `useCastFeed` | the cast window, mirror and network display kept in step; the mark |
| `useRecording` | the one Record button; in a portrait clip it also lays the wall's canvas out 9:16 for the clip (`wallRef`, `stageRef`, `phone`) and returns `phoneRecording` for the phone's More sheet |
| `useGlides` | a setting walked to a value over seconds |
| `useRowFades` | a mixer row's take button |
| `useRemote` | the phone remote's link, both ways (including `pad-hold` hits, pressure, lifts and Track Select picks through `lib/padDoor.ts`, PLAN 30c-1); and the TVs at home, `tv` (a `TvAtHome`: watching, asking to pair, paired, and Allow, No, Forget; PLAN 12-tv, 12-tv-2, `lib/tvFeed.ts`); builds and diffs snapshots lazily via `remoteSnapshot.ts` (`createRemoteSnapshotBuilder`, `subscribeRemoteStores`, `RemoteSnapshotDeps`) only while a peer is listening (PLAN 46p) |
| `remoteSnapshot.ts` (not a hook) | stateful builder and store subscriber (`createRemoteSnapshotBuilder`, `subscribeRemoteStores`, `RemoteSnapshotDeps`) for `useRemote`, caching preset/set/song/bench/sequencer lists and computing `diffRemoteState` deltas with version numbers (PLAN 46p) |
| `useInkTitle` | the named song's title (named by hand since song ID was retired, 2026-11-27) poured as ink when it changes and the Title switch is on (PLAN 37x-10), called by `useRemote` |
| `useLogoMelt` | the wordmark poured and melted when the Live Show goes live or a Record take starts, with Logo melt on (PLAN 37x-11), called by `useRemote` |
| `useShowWarning` | the photosensitivity warning put up on the same two edges, with Show warning on (PLAN 14r-7, lib/showWarning.ts), called by `useRemote` |
| `useShowFeed` | the plate's colour to the rig, and colour, sound and the beat to a VJ app (OSC out's switch) |
| `useSongSequences` | the set item, sequence or preset made for a song, up when it is named; a song's sequence stopped at its end (moved out of App for 28h-8) |
| `useSongScore` | a song's show while it plays, and its score (`lookPlaying`: the look that is up, as a show names it); publishes the shows to `songShowNow.ts` and sets its door for the assistant |
| `useListen` | Listen in the Songs panel: the song named, added, and its show designed once heard through (PLAN 28h-8) |
| `musicNow.ts` (not a hook) | the music player, for the remote link to report (`usePlayerNow`, `readPlayer`, `subscribePlayer`, `publishPlayer`, `usePlayerReport` from `useSoundState`), and the door the owner's assistant opens, plays, seeks, loops and closes it through (`askMusic`, `setMusicDoor` from `useSoundSource`, `setLoopDoor`, `shelfTrack`, `ASSISTANT_MUSIC_PATH`) (PLAN 44k-2) |
| `earNow.ts` (not a hook) | the ear's presses, for the remote link to report (`useEarNow`, `subscribeEar`, `publishRoom` from `useCastFeed`, `publishListen` from `useListen`), the live audio reader for the Mixer analyzer (`setLiveAudioReader` from `useCastFeed`, `readLiveAudio`), and the doors the owner's assistant calibrates, switches the song detector and Listens through (`askEar`, `setCalibrateDoor` from `useBench`, `setDetectorDoor`, `setListenDoor` from `useListen`, `LISTEN_NAME_MAX`) (PLAN 44k-10, 34c) |
| `recordNow.ts` (not a hook) | recording's options and the kept Takes, for the remote link to report (`useRecordNow`, `subscribeRecord`, `publishRecord` and `setRecordDoor` from `useRecording`, `readRecord`, `TAKES_LISTED`), and the door the owner's assistant sets what Record makes, the Plate video's quality, fps, container and sound, and replays, stops and deletes a Take through (`askRecord`) (PLAN 44k-11) |
| `mediaNow.ts` (not a hook) | film, pours, the room camera and the mark, for the remote link to report (`useMediaNow`, `subscribeMedia`, `publishMedia` from `useFilm`, `usePour`, `useSceneSource` and `useCastFeed`, `publishCameras` and `cameraName` from `useFilm`, `readMedia`), and the doors the owner's assistant drives them through (`setMediaDoor`, `askMedia`, `ASSISTANT_MEDIA_PATH`; PLAN 44k-13). `useFilm`'s `startFilmCamera` and `startFilmWindow` now return why they failed (null once on); `usePour` gains `pourImageFrom` internally |
| `projectorNow.ts` (not a hook) | The projector, for the remote link to report and the owner's assistant to run (`useProjectorNow`, `subscribeProjector`, `publishCast` from `useControllers`, `publishWall` from `useOutput`, `readProjector`), and the doors the owner's assistant and phone remote run it through (`setCastDoor`, `setWallDoor`, `askProjector`, `toggleWallTest`; PLAN 44k-15, 8e-1): the show's window, the projector mode, the wall's geometry and grade, the test card and Identify. The types are `remoteProtocol.ts`'s `ProjectorNow`. `useControllers` takes `stopCast` |
| `deskNow.ts` (not a hook) | The desk, for the remote link to report (`useDeskNow`, `subscribeDesk`, `publishDesk` from `useDesk`, `publishPalette` from `usePaletteLock`, `publishHand` from `useHand`, `publishAmbient` from `useAmbientMode`, `readDesk`), and the doors the owner's assistant runs it through (`setDeskDoor`, `setHandDoor`, `setPaletteDoor`, `setAmbientDoor`, `askDesk`; PLAN 44k-16, 44k-17): the tab up, the tabs' edits, a panel docked, floated, opened, closed or folded, a tab's plate mode, the pins, the MIDI activity overlay, Ambient TV, the palette lock, the tool, its amount and the plate in hand. Finds tabs, panels and palettes by name, and keeps a delete or a reset once for Undo (`tab-restore`). `HAND_TOOLS`, `HAND_AMOUNT`. |
| `editNow.ts` (not a hook) | The set list and the sequences built by the owner's assistant (PLAN 44k-16a): the door `useSetActions` sets (`setEditDoor`, `EditDoor`) and `askEdit`, which `useRemote` answers `assistant-edit` with: a set's items added by a look's or a sequence's name, taken out, moved, named and tied to a song, the set renamed, emptied, kept, opened, its kept copies deleted, a set list file read or written; a sequence read, made, copied, renamed, looped, deleted, its stages added, changed, moved, taken out, its song bound, its file read or written. Keeps each edit for Undo (`restore`) and puts it back only while the performer has not changed it since. `EDIT_READ_OPS`. `setNow.ts` gains `readSetNow` and the kept sets (`saved`) in `SetNow`, `useSetListState` publishes them |
| `useDesk` | The desk's own state, moved out of App() whole: the tabs (`useDeskTabs`), the rides' and the recipe's pins, the MIDI activity overlay; publishes them and sets the desk's door |
| `useHand` | What is in the hand, moved out of App() whole: the tool (`HandTool`), each tool's amount, the plate in hand (held to the stage's plates, `setStageLayers`); publishes them and sets the hand's door |
| `outputsNow.ts` (not a hook) | OSC out, MIDI and NDI® Out (lib/ndiOut.ts, read only; PLAN 13.3), for the remote link to report (`useOutputsNow`, `subscribeOutputs`, `publishOscOut` from `useShowFeed`, `publishMidi` from `useControllers`, `readOutputs`), and the doors the owner's assistant switches them through (`setOscOutDoor`, `setMidiDoor`, `midiDoorOf`, `askOutputs`; PLAN 44k-14). Ports by name, ids kept here. The types are `remoteProtocol.ts`'s `OutputsNow` |
| `soundNow.ts` (not a hook) | what the show hears, for the remote link to report (`useSoundNow`, `subscribeSound`, `publishSound`, `readSound`), the microphone's inputs by name and the one chosen (`publishInputs`, from `useSoundState`, PLAN 44k-12), and the door the owner's assistant changes it through (`askSound(source, device?)`, `setSoundDoor`, `ASSISTANT_SOURCES`, `DEFAULT_INPUT`), set by `useSoundSource` (PLAN 44j) |
| `systemHeardNow.ts` (not a hook) | whether the native Mac app's System audio has heard anything, for the note under the source on the desk and the phone (`useSystemHeard`, read by `SystemSoundNote`), and the watcher `useSoundSource` starts when System audio is chosen and stops when it is left (`watchSystemHeard(ask)`: the bridge's `systemAudioStats` asked every two seconds while nothing is heard, every ten after; an ask the app fails to answer leaves the note as it is and is asked again in ten, an answer of nothing ends the asking) (PLAN 13-native-3a; `npm run systemheard`) |
| `tempoNow.ts` (not a hook) | the beat clock's tempo and Link, for the remote link to report (`useTempoNow`, `readTempo`, `subscribeTempo`, `publishTempo`), and the door the owner's assistant sets them through (`askTempo`, `askLink`, `setTempoDoor`, `TEMPO_MIN_BPM`, `TEMPO_MAX_BPM`), set by `useTempo` (PLAN 44k-7) |
| `setNow.ts` (not a hook) | the set list, the armed item, the live item and the fade, for the remote link to report (`useSetNow`, `subscribeSet`, `publishSet`), and the door the owner's assistant arms and Goes through (`askSet`, `setGoDoor`, `setCueDoor`), and the phone controller arms an item by its id through (`armSetItem`, PLAN 12-ctl-1), set by `useLookFades` and `useSetListState` (PLAN 44k-3) |
| `songShowNow.ts` (not a hook) | the song shows in brief and the song's score, for the remote link to report (`useSongsNow`, `readSongs`, `subscribeSongs`, `publishSongs`, `showBrief`, which carries the song's own `title` for the phone controller; `publishScore`, `publishScorePosition`, `readScore`, `readScorePosition` for PLAN 28h-5; `hearSongAgain`, `useSongMemoryRev`, `bumpSongMemory` for PLAN 28h-11), and the door the owner's assistant and phone remote read, edit, run, pin, nudge and forget maps through (`askSongs`, `readShow`, `setSongsDoor`, `setFollowDoor`, `pinScore`, `ASSISTANT_ACTION_PREFIX`, `SONG_NUDGE_MAX_S`), set by `useSongScore` and `useShowLibrary` (PLAN 44k-5, 28h-5, 28h-11) |
| `songCue.ts` (not a hook) | where the owner's assistant's song action lands: `setSongCueSink`, set by `useSongScore`; `addSongCue`, called by `useRemote` (PLAN 44f) |
| `songTitle.ts` (not a hook) | where a song's title goes: `setSongTitleSink`, set by `useRemote` (the corner caption only since the ink was shelved, 37x-10m; `titleCaption` deleted); `showSongTitle`, called by `useSongScore` and `useInkTitle` (PLAN 37x-10j) |
| `useSongRendering` | a song rendered to a film, and `loopRender`, a seamless Canvas loop (PLAN 43b) |
| `useControllers` | MIDI, the gamepad, the projector window; takes `hand` (useHand) and `setSelectedLiquidId` for the grid's pads (PLAN 30c) |
| `usePadHits` | The grid's pads held on the plate (PLAN 30c): lib/padHits.ts's holds stepped at 30 Hz while any is held, each pad's tool, liquid and colour filled from the hand at the hit, Track Select's picks, each tool's Amount from the device knobs, the pads' LED colours; opens lib/padDoor.ts for the phone's pads |
| `useCommandPalette` | the palette's commands, panel/section indexing, the `?` shortcut sheet state, and the keyboard; `openPanelNow`, a desk panel opened or brought forward on the tab in view (the Video dot, PLAN 14ag-9) |
| `useDeskHandlers` | stable ref-backed callbacks (`handlers`), `ccFor`, `amountOf`, and memoised slices (`status`, `savedLooks`, `savedSetsNames`, `performance`, `cuedLook`, `dyeBottles`, `behaviourBottles`, `swatches`, `screens`, `renderSection`, and phone slices) for the desk and phone (PLAN 46h) |
| `useCheckHooks` | the checks' `?debug` doors (`lib/checkHooks.ts` declares them) |
| `useCrashState` | the black box's half from here |
| `mixActions.ts` (not a hook) | `askMixAction`, `MixAction`: mixer MIDI pad actions (`mix-raise-*`, `mix-blend-*`, `mix-fade-*`) moved out of `App()` for the size budget |

`shared.ts` holds what App and several hooks read: the look the page opens on, `randomLook` (the phone's Random look and a new song's look, through `pickLook`, PLAN 45a-13), the shapes
of an armed look and the wall's look, and the keys the sound and the room camera are kept
under (`MAC_SYSTEM_AUDIO_KEY` since PLAN 14y-2: the Mac app's System audio, kept across a
relaunch). A check that reads App's source as text reads App and these together
(`scripts/appSource.mjs`). What has not moved yet, and why, is PLAN 19ai-8a.
