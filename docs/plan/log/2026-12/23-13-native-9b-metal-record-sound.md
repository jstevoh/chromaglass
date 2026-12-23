# 13-native-9b: Record and Save a still on the Metal plate go to the app, with this Mac's sound

Ships: 13-native-9b

The owner, 12-23: get native going on sound first, in takes and in the stream, ahead of the rest
of the native move. On the Metal plate (on by default since 13-native-6g) the picture is drawn by
the app's helper into IOSurfaces under a transparent page, so the page's canvas holds nothing:
the page's Record filmed an empty canvas, and under the app WebKit's recorder had no sound of its
own either. The app already wrote takes from its surfaces with the system's sound
(`SurfaceRecorder.swift`, 13-native-9 and 6b-20) and saved stills from the helper's grab, but
nothing on the page asked it to.

Now, when the wall plays on the app's door (`macEngineDoor()`), the one Record button posts
`record` on/off and Save a still posts `still` on that door (`src/engine/macTake.ts`,
`src/app/useMacTake.ts`, folded into `useRecording`). The app answers `recording`, `recorded`
(its take's stats: seconds, bytes, frames appended, the writer's status, whether a sound track
was written) and `still`; `components/plateMac.ts` routes them to the page's Record instead of
the engine's reader, which would drop them. The page's Sound in the video reaches the app as
`sound`: off, `SurfaceRecorder` starts no tap and the take has no sound track. A take that got no
frames (the writer cancelled) is said as an error rather than shown as a file. The desk's Record
panel and the phone's Record sheet both show the app's last take and still and the button
(`components/MetalRecord.tsx`, one component for both). A page that lost count of a running take
(a reload mid-take) is told `recording` again with the take's path rather than starting a second.

The stream's sound header rides in from 59-24a (the earlier draft this builds on): the Mac's
WebKit gives a whole ES descriptor for AAC, which `audioSpecificConfig` now unwraps, so players
and the RTMPS stream can open the native app's sound.

Checks: `npm run enginewire` 135/135 (5 new: the answers reach Record and not the engine, with a
control; no answer shadows an engine message; the lines' shapes; the Swift switch's `record` and
`still` cases and the take's `withSound`), `npm run lint`, `npm run sizes`, `npm run quick`.
What the cloud cannot see (a take's sound track and its level, the stream's sound on YouTube) is
in docs/plan/needs/13-native-9b-sound-mbp.md.

## Found

- **13-native-9b-2** (S, open): a portrait clip (9:16) is not cut from the app's take: under
  the Metal plate Record makes the landscape take only. The crop belongs in `SurfaceRecorder`
  (a source rect into the writer's buffer) or in a pass after it.
- **13-native-9b-3** (S, open): the remote phone and the owner's assistant cannot ask for a still:
  `server/assistantRecord.js` `RECORD_DO` has no `still` verb. Needs a server change and its
  `askRecord` case, which calls `saveStill()`.

- **19am-ci-logic-room** (S, open, CI): the `Measure · logic` part of a pull request's CI sits
  at its 25-minute limit (`checks.yml`, `timeout-minutes: 25`) on every branch: a green run on
  another branch the same afternoon took 24 min 59 s. This branch's runs were cancelled at the
  limit twice (1494 s and 1508 s, 153 of 160 steps, nothing failed), both on eastus machines,
  where the same steps ran 20 to 30% slower than on westus2 (slosh 265 s against 206 s, desk 205 s
  against 150 s). The change itself does not slow them: `npm run desk` took 209 s on this branch
  and 367 s on main in one cloud session. The part needs splitting or room, by whoever owns CI;
  the checks themselves stay as they are.

## Notes

- **13-native-film-1d**: answered for Song films by appfilm (59-24, the draft this builds on),
  which muxes the track at the film's clock. A stepped `nativefilm` take stays silent by design:
  in a stepped take the plate hears nothing live, so there is no live sound to mux, and a fake
  mux of the wall clock's sound would not line up with the stepped picture.
- **13-native-9c** (the RTMPS stream from the app's surfaces) and **9d** (the HLG take's white
  against the grab) stay open; the stream still encodes the page's canvas, which under the
  Metal plate is empty. Until 9c lands the rehearsal's stream needs the page's plate.
