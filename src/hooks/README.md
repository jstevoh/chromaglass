# src/hooks

React hooks that own a device, a browser API or a clock (microphone, MIDI, cameras, projector, recorder, remote link) and hand its readings to the app. The arithmetic lives in `src/lib`; a hook is the glue.

## Start here

- `useAudioAnalyzer.ts`: `useAudioAnalyzer`, `AudioData` (re-exported from `lib/audioData.ts` since PLAN 50d-5d, so the engine can hold one), `Ear`: the show's ear. `Ear.view` is its ten-a-second reading as a store, not state (PLAN 46f): `useEarView.ts` has `EarView` (`get`, `subscribe`), `createEarView` and `useEarView(view, select)`, which renders the component that calls it only when what it selects changes. `Ear.live` is every reading, for readers on their own clock. `Ear.news(fn, every?)` calls back on the view's ten a second, or with `every` on each reading and on the ear's stop (a plate whose engine is in a worker asks for that, PLAN 50d-5e-6b). `Ear.earPorts(make)` lends the ear's AudioWorklet a port `make` returns (asked again at each worklet start; returns the unsubscribe; `make` is an `EarPortMaker` from `lib/tapClock.ts` and is handed the System audio tap's `HeardClock` when the tap plays into the ear's context, PLAN 54i-13a): the wall's plate in a worker hears the hits on it (PLAN 50d-5e-6). Nothing above a readout renders for a reading: a new reader of the level is a leaf with `useEarView`, never state in `App()`.
- `useMidi.ts` (48 KB, grep it): `useMidi`, `MidiHost` (`playSetItem`, `getAddonDial`, `setAddonDial`), `MidiDevice`, controller maps, clock and timecode; `importFile` reads through `fileText` so oversized maps are refused before reading (PLAN 61b-6); a mapped fader's move and a struck note hand the host the message's own time, `MidiHost.setSetting(key, value, at?)` and `noteStruck(velocity, source, at?)` (PLAN 54i-2d); also `bindSlot`, `dawNames` and `onDawSlot` for DAW bridge automation slots (PLAN 13.7a). Its result's `open` (PLAN 44k-14) says Web MIDI answered, what the assistant's MIDI switch waits for. Its result's `ports` is a `SavedPorts` (`lib/midiPorts.ts`): the chosen input's and output's ids in this host with their names beside them (`inputName`, `outputName`), settled against the listed ports whenever they are read, so a choice saved in a host with other port ids is found by its name once (PLAN 13-native-3d, `npm run midiports`).
- `useMusicIntelligence.ts` (33 KB, grep it): the song named by hand (`manualTag`; automatic song ID, `listenNow`, `identifying` and `fingerprintEnabled` were retired 2026-11-27 to `archive/song-id/`), song maps, performances. Its second argument is the ear's `live` ref, read on the hook's own timers (it was the ear's state, PLAN 46f). `positionNow()` reads the song's position at the call (`state.positionSec` is set every 500 ms). A song named into a silence waits for its first sound and begins there (`lib/songSilence.ts`, PLAN 54r-6k, `npm run songwait`): `track.identifiedAtMs` moves to that moment. `state.heardMap` keeps the map a first listen made after its song ends (Listen, PLAN 28h-8).
- `useShowSequencer.ts`: transport over a `ShowSequence`'s stages (`SequencerSongSource`, `setSongSource`, `startAt` with `forSong` to follow the song's clock, nudge and sections, and named section targets, PLAN 28h-4). `upsertSequence` and `removeSequence` change the owner's list through its own updater (several in one go all land: a set list file's sequences), and `putSequences` replaces it whole (the assistant's edits and their Undo, `app/editNow.ts`, PLAN 44k-16a).
- `useOwnLenses.ts`: `useOwnLenses()` returns `[shelf, setShelf]`: the owner's own Lens Types (`lib/lensFile.ts` `loadCustomLenses`), re-read when `setShelf` stores a shelf and fires `cg-own-lenses-changed` or another tab writes the key, so every picker lists the same lenses (PLAN 31f-5).
- `useProjector.ts`: `useProjector`, `pickProjector` (the screen the Mac app's Projector menu marks `isWall`, else the first that is not built in), `ProjectorMode`.

## Contracts

- Imports `src/lib`, `src/types`, `presets`, `constants`, React. No components (`useSongRender` takes `FrameDigest`, `VisualizerRender` from `sim/frameTypes.ts`, types only). Never `src/gpu`.
- Called from `App.tsx` and from the hooks in `src/app/` (several name the hook file they wrap in their headers). Components take `useEarView` and `EarView` (`components/EarLeaves.tsx`: `EarPercent`; `settings/SoundSection.tsx`'s room readout), `useEscape`, `useMidiTouch`, `useRemoteLink`, `useGamepad`, `useWakeLock` and the types `TabEdit`, `MidiController`, `Recorder`, `SongRenderState`, `SongShowStatus`.
- `lib/sceneMap`, `lib/songTrack`, `constants.ts` and `sim/` take the type `AudioData` from `useAudioAnalyzer`.

## Files

- `useCameras.ts`: cameras plugged in (re-lists on `devicechange` and `CAMERAS_CHANGED_EVENT` from `lib/cameras.ts`).
- `useCastSession.ts`: casting, sender side (`useCastSender`). It also returns `receiverBuild` (the projector window's build when it is not this page's, from the receiver's hello; null when it is) and `dismissBuild` (PLAN 14k).
- `useDeskLayout.ts`: `useDeskTabs`, `TabEdit`, the desk's tabs; its `restore(change)` commits any change to the list as an edit is, for the owner's assistant's Undo (PLAN 44k-17, `app/deskNow.ts`).
- `useDeviceTilt.ts`: phone tilt as Gravity.
- `useEscape.ts`: Esc closes; given the window a sheet is drawn in (a panel's own window, 8g-1), it listens there and keeps the key from the desk.
- `useMoirePreview.ts`: whether the moiré pack's controls move here, and a copy without it a minute's try (the desk's Moiré Sheets section and the phone's Looks sheet both call it; PLAN 45a).
- `useEarView.ts`: the ear's view as a store, the hook a readout subscribes with, and `earNews(view, onReading, fn, every?)`, what `Ear.news` is made of.
- `useInputFacts.ts`: `useInputFacts`, `InputFacts` (`rate`, `channels`, `clipping`, `humHz`), `inputFacts(stream, clipping, humHz?)`, `inputFactsWords`, `INPUT_CLIPPING_WORDS`, `inputHumWords`, `publishInputFacts`: what the input hands the show, a store `useAudioAnalyzer` fills and `components/InputFactsNote.tsx` reads (PLAN 14g-1c, 14g-1f; `npm run earsides`, `inputpick`).
- `useFilmSense.ts`: the film, read back.
- `useGamepad.ts`: game controller as a hand. `GamepadHost.gesture` takes the pad's `Gamepad.timestamp` as its last argument, `at`, for Input Delay (PLAN 54i-2f).
- `useMidiTouch.ts`: flash on a controller touch.
- `usePreviewFrame.ts`: where the plate is painted. While there is a hole, its top is also the CSS property `--plate-hole-top` on the document, which the Settings drawer starts at (PLAN 14ae-4b).
- `useRecorder.ts`: record the canvas. `videoFormats(includeAudio)` lists the containers this browser's encoder writes (PLAN 44k-11, for the owner's assistant to be refused one it lacks). `RecorderOptions.shape` (`'plate' | 'portrait'`, PLAN 34f) makes a clip 9:16 (`lib/clipFrame.ts`); `start` returns whether it began, and `useRecorder(defaults)` takes the starting options. A WebM take is given its length (`lib/webmDuration.ts`, PLAN 13-native-5) before it is saved or becomes `lastTake`, so `lastTake.seconds` is the file's own length.
- `useRemoteLink.ts`: laptop side of the phone remote (returns `{ status, send, retry, notifyStateChanged, clock }`, `clock` the `RelayClock` its pings keep, and `send(message, at?)` stamps a controller's hands with `at` on the show server's clock, using the optional event `timeStamp` when > 0 and not ahead of now, PLAN 54i-2b, 54i-2g; takes `onBinary` for binary `CGPC` DAW bridge audio frames on display sockets); a controller's `hello` carries `page`, one random word per page load, so the show server puts out that page's dead socket when it comes back (PLAN 54n-4b); also a network display's, a TV's at home (role `tv`, PLAN 12-tv) and a guest's page (role `guest`, PLAN 14m-guest); a display's and a controller's hand the server's `guests` message to `lib/guests.ts`. Accepts `listening` and `buildState` so nothing is built or stringified while no peer is listening (PLAN 46p).
- `useSceneCamera.ts`: the room camera.
- `useSongChange.ts`: a new song, on a beat; from a live source, where the band comes back.
- `useStandby.ts`: `useStandby`, the stand-by card's state for the desk (`lib/liveStandby.ts` holds the switch, without React, because the engine reaches it).
- `useSongRender.ts`: render a song.
- `useSongShows.ts`: a song's show, ticking every frame (`SONG_SHOW_TICK_MS`) on `positionNow` when given. A followed show runs from the top again when `track.identifiedAtMs` moves (PLAN 54r-6k).
- `useUserPresets.ts`: own presets.
- `useFavorites.ts`: `useFavorites()`, the starred look ids from `lib/favorites.ts` as React state (and rereads them when another window of the app changes the store).
- `useWakeLock.ts`: screen stays on (the browser's wake lock; inside the iPhone and iPad app, the app's own idle timer through `lib/iosShell.ts`).

## Checks

`npm run lint` always. Sound (`useAudioAnalyzer`): `shelf`, `music`, `ears`, `renders`, `kicks`, `clicks`. `useCastSession`, `useProjector`: `desktop`, and `castbuild` for the hello's build. `useRemoteLink`: `applink`, `remotemix`, `phonelink`, `tv`. `useDeviceTilt`: `phone`, `layout`. `useDeskLayout`: `panel`, `desk`.
