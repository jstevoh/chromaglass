# 14. The show at the gig: hearing, timing, speed and the picture on the wall

This section is in 3 files, cut between items: `14-show-at-the-gig.md`, `14-show-at-the-gig-2.md`, `14-show-at-the-gig-3.md`.

Asked on 2026-09-27: "What else am I missing in plan.md? What other efficiency,
latency, and quality updates would help us". The code was read for it the same day,
four ways at once (what a frame costs, how late the plate answers, what the wall
shows, what stops a set), against this plan, `docs/roadmap.md`,
`docs/stability-plan.md`, `docs/webgpu-plan.md`, `docs/filters-plan.md` and
`docs/rig-plan.md`, so that nothing below is already written somewhere else. Items have
shipped since; the running order says which. Each item says what the code does now, with where, whether that is read in
the code or inferred from how a browser behaves, and what would measure a fix. The
order is what a performer or an audience would notice first.

What is already handled and so is not here: the wake lock (re-taken on every return
to the page, and held by the projector window too); the picture when the show window
is covered (the projector window drives the frames); fades, the dimmer and the
gamepad on timers rather than animation frames; MIDI unplugged and plugged back in;
the phone link's reconnect; readbacks that skip rather than wait; splats landing in
the frame they were made; dither before every 8-bit screen; the plate's bicubic
upsample. Display-P3 and HDR are H4 in `docs/roadmap.md`, linear-light blending is
deferred in `docs/webgpu-plan.md`, and the soft edge between projectors is rig R3.

## 14a. The show goes deaf when its window is hidden

**Shipped** (#191): the ear keeps hearing behind the wall, and says when it is deaf (`npm run ears`). How it was found, built and measured is in [`docs/plan-shipped.md`](docs/plan-shipped.md), under the same number.

*Still owed:* the owner's look on the Mac, covering the show window with another app
for thirty seconds and reading `chromaglassCastState().ear.reads` before and after
(about sixty ticks a second with no wall, and the desk not saying "not hearing").
The worker's tick is chosen because a hidden page's own timers are held to about one
a second; that is Chrome's documented behaviour and cannot be shown headless.

~~*Found along the way, not done:* the look fade, the dimmer, the drift glides and the
simulated band run on the page's own timers (`showInterval`, `simulatedMusic.ts`),
moved there so a covered window would not freeze them.~~ **Shipped as 14a-timers**: `pumpShowIntervals(now)` in `src/lib/showClock.ts` is driven from the ear worker's 16 ms tick and `simulatedMusic.ts` runs on `showInterval`, so a 4 s look fade steps 121 times hidden (was 4) and 121 visible (`npm run timers`; [`docs/plan-shipped.md`](../plan-shipped.md) §14).

## 14b. With the wall up, the plate may draw twice a refresh and the governor cannot see it

**Shipped** (#203, #236): one draw a refresh with the wall up, and on a busy machine the wall no longer costs the show its own frames (`npm run wall`). How it was found, built and measured is in [`docs/plan-shipped.md`](docs/plan-shipped.md), under the same number.

*Still owed:* the owner's look with a real projector on its own display. And stepping down under a wall at all: it is new behaviour, from 14b and
14c together (the governor fed real intervals now, and a ladder built from the stage),
and nobody has seen it happen on the Mac.

*Found along the way, not done:*

- *On a busy machine the wall repeats frames the show missed.* The gate still works to
  the median gap of a clock, which a window missing refreshes reads as two or three, so
  an ask in a refresh the show missed is turned down when it comes under 1.2 refreshes
  after the last draw. `npm run wall` on its busy machine three quarters of a refresh
  behind drew 35.0 for 44.0 slots served (0.8), and the Mac runs 0.68 to 0.91 of the
  slots. The floor does
  not catch it (each window still gets its own frames) and the ceiling allows it. Taking
  the refresh from the shortest gap that recurs, as `wall` measures the display,
  brings it to 0.90 to 0.95 in the arithmetic, at the cost of up to a quarter more draws on a
  machine already short of time; whether the wall's smoothness is worth that is the
  owner's call. Measure: the busy phase's draws against its slots.
- ~~*A 120 Hz laptop with a 60 Hz projector draws 120 a second.*~~ **Shipped** (14b-120, `DrawGate.paceTo = 'wall'` in `src/lib/drawGate.ts`, `npm run rungs`; story in `docs/plan-shipped.md`).
- *The wall's older "asking for one draws one" line cannot fail on the ask.* It asks
  thirty times with the show's own frames running and counts every frame drawn, so
  the show's own clock alone passes it (and did before this: 60 a second is over its
  twenty in half a second). The new "covered, every ask the wall makes draws" line is
  the one that measures an ask; the older one should be run covered, as that one is.
- *The full app on software WebGPU loses its device every few seconds* in a cloud
  session ("A valid external Instance reference no longer exists", after about sixty
  frames, then some six seconds to recover), which is why the app's pixel checks
  cannot run there even with `PW_WEBGPU=1`, not only its readbacks. Worth knowing
  before anyone tries to make them.

## 14c. The projector's resolution comes from the laptop's pixel ratio

**Shipped** (#194): a wall's pixels are the wall's, not the laptop's ratio (`npm run rungs`). How it was found, built and measured is in [`docs/plan-shipped.md`](docs/plan-shipped.md), under the same number.

*Still owed, on the Mac:* whether 1024² holds on a 1080p wall. 2.07 Mpx sits between
what was measured to hold (1.0) and to fail (4.1), so what `npm run ladder` with a
stage should show is the canvas at 1920×1080 on the top three rungs, 1440×810 and
960×540 below them, whatever the laptop's ratio, and 1024² at 1920×1080 at or near 30
fps at thirty steps. If it does not hold, the gate comes down to what does. And the
owner's look at a 0.75 rung on a real projector through the 'high' mirror.

*Found along the way, not done:*
- `npm run ladder` cannot attach a stage. It opens one page, and a wall window opened
  from it would share that page's device scale factor, so a Retina laptop driving a
  1x projector cannot be staged in one browser context. A `?stage=1920x1080`
  diagnostic knob, like `?dpr=`, calling `setStage` would let it measure the wall.
- ~~A 4K wall opens at 512² on all 8.3 Mpx, as it did from a 1x laptop before.~~ **Shipped** (14c-4k, `stageLadder` in `src/lib/platform.ts`, `npm run rungs`; story in `docs/plan-shipped.md`).
- ~~The readout says "512² · 1.0x" on a wall too, where 1.0 is now a share of the wall rather than a pixel ratio.~~ **Shipped** (14c-readout, `engineLabel` in `src/sim/stepping.ts`, `npm run rungs`; story in `docs/plan-shipped.md`).
- ~~A wall coming or going builds a new governor, which forgets a step rate it had given up and waits out its settling period again, and forgets rungs a solver that would not start had marked failed.~~ **Shipped** (14c-governor, `QualityGovernor.carry` in `src/lib/governor.ts`, `npm run rungs`; story in `docs/plan-shipped.md`).
- `PW_WEBGPU=1 npm run phone` went red once in two runs on "spreading them zooms in by
  as much as they spread" (3.00 times of 3.40): the zoom was read before the pinch's
  last move landed, on a software plate a few frames a second. Green on the rerun; the
  phone's code was not touched here.

## 14d. The beat clock hears a smoothed bass level, not the kick

**Shipped** (#199): the clock hears the kick's onset, by its time (`npm run kicks`); counting heard kicks in the app on the Mac is 10.4's. How it was found, built and measured is in [`docs/plan-shipped.md`](docs/plan-shipped.md), under the same number.

## 14d-3. The smoothed levels sit at 1 on a loud record

**Measured 2026-11-07** on the six 1920s films (scratch beat statistics, frame by frame as
the render hears them): `bass01` and its neighbours stay pinned at 1 for most of a song
once the record is loud, so a patch that Follows a level moves for the first seconds and
then not at all. The level's ceiling is a fixed dB, not the song's own range. *Fix:* scale
each smoothed level against its own running range (a slow max and floor, as the ear's
reference already falls), so a level keeps moving inside a loud song. *Measure:* a
`bands` case on a loud fixture: the fraction of frames a level sits within 2% of 1, today
and after.

## 14d-4. A low chord fires the kick

**Measured 2026-11-07** in `npm run pulse`'s band: an F chord (175 Hz fundamental) fires the
kick (30–120 Hz) three times in a row every 8.6 s, through the analysis window's leakage;
on the Wolverines the kick fires 22 times a minute, in runs on the low notes, with no
kick drum on the record. 14d-2 made the beat robust to it (a run on one chord is never three
steady seconds of kick), but the kick itself, and anything reading `onsets.kick` directly,
still fires. *Fix:* hear a kick only where the rise below 120 Hz is not the skirt of a
peak above it (compare the band's rise with its neighbours', or require the region's own
spectral peak to sit inside it). *Measure:* `pulse`'s kick-only control, kicks a minute on
the horned band, today about 7.

## 14d-5. Onsets land on the frame grid

**Measured 2026-11-07**: 30 ms hats at 30 fps drop out of `pulse`'s loop for a bar every
7.5 s: a hat that starts and ends between two analysis frames is never seen rising. The ear
takes one spectrum a frame, so an onset's time is quantised to the frame and a short one can
fall through. The check's hats are 60 ms. *Fix:* the render's ear (`songTrack.ts`) can take
spectra at a fixed rate independent of the film's (say 200 a second) and hand the frame the
onsets that landed since the last one, with their own times; the live ear the same off the
analyser's own buffer. *Measure:* `pulse`'s loop with 30 ms hats at 30 fps, quarters caught.

## 14d-6. Surface hiss sets the threshold of the ear's wide onsets

**Measured 2026-11-07**: the ear's whole-spectrum onset (`level`, 30 Hz–16 kHz, plain flux)
fires 4 to 45 times a minute on the six 1920s films, against 45 to 135 for SuperFlux over
60 Hz–4 kHz (the table in `pulseEar.ts`): half its bins are hiss churning a few dB a frame,
and the churn sets the median its threshold stands on. 14d-2 built its own onset for the beat
and left the other regions as they were. *Fix:* the same maximum filter and a band edge at
the record's hiss for `level` and the snare and hat regions where a reading is old or noisy.
*Measure:* hits a minute on the six films and the pulse fixtures' noise line.

## 14d-7. Where the kick comes and goes, the beat flips between kick and band

**Measured 2026-11-07** (scratch beat statistics): on funkorama, a funk track whose kick
skips bars, the beat is the kick for three steady seconds and then the band's pulse until the
kick is steady again, 122 beats a minute where the song is 107 bpm. The pulse is held to a
quarter second, so the extra beats are eighths, not a strobe, but Kick hit lands on some
off-beats there. *Fix:* hand back to the pulse only when the beat clock, locked to the
kick, misses more than a bar of predicted beats, so a skipped kick is filled by the clock's
own prediction and not by the band. *Measure:* a `pulse` case with a kick that skips one bar
in four: beats a minute against the tempo, and the fraction off the quarter grid.

## 14d-8. The pulse's 0.2 dB floor is not held by a check

**Found 2026-11-07** (check-skeptic on `npm run pulse`): the floor under the pulse's threshold
(`PULSE_MIN_DB`, 0.2 dB) was chosen on the six 1920s songs (the table in `pulseEar.ts`), but
`npm run pulse`'s synthetic band passes at 0.5 and 1.0 too, so a change that raised it back
to where Caruso loses a third of his beats would stay green. *Fix:* a fixture whose attacks
sit where the songs' quiet ones do (a soft banjo under a loud held voice), so 1.0 dB drops
them and 0.2 keeps them. *Measure:* `pulse` with the floor at 0.2, 0.5 and 1.0: the beat's
catch on that fixture.

## 14d-9. SuperFlux's vibrato suppression is not tested on its own

**Found 2026-11-07** (check-skeptic): `pulseEar.ts` measures each bin's rise against the
loudest of its neighbours a frame before (Böck and Widmer's maximum filter) so a sung note's
vibrato is not an onset, but the pulse check's held chord with vibrato makes no pulse with
the filter removed either: the median-and-MAD threshold already eats a steady vibrato.
*Fix:* a voice whose vibrato deepens and quickens through a phrase (as a 1920s tenor's
does), where plain flux fires and the maximum filter does not. *Measure:* pulses a minute on
that voice, with and without the filter.

## 14d-10. A long song's plate drifts, brighter or fainter, by its end

**Measured 2026-11-08** (the six 1920s films, brightness every 15 s, before and after 14d-2):
with the beat feeding Kick hit, Rachmaninoff no longer fades but Whiteman still does (it ends
at 29 against 45 at its start), and Oliver's second half runs brighter (120 to 133). Wolverines
peaks lower (97 against 113); Bessie and Caruso hold. So over three minutes the plate does not
hold its level: dye in and dye out are not balanced for the song's whole length. Noted, not
fixed: the owner has not asked for it. *Measure:* the brightness of each 15 s window against
the first minute's, on the six films; *fix* in the dye budget the beat feeds, never by
normalising the picture.

## 14e. The picture and the room disagree about when the kick is

**Read in the code; the output delays are inferred.**

- *The app's own songs* are analysed from `captureStream()`, before the output
  device, and nothing reads `outputLatency`, `baseLatency` or `getOutputTimestamp`.
  On wired output that roughly cancels the analysis delay; on Bluetooth or AirPlay
  (150–300 ms) the plate leads the room by that much, and a locked kick adds Beat
  Lead on top. For a shelf song the precomputed `SongEar` (`songTrack.ts`, used today
  only by Render) could be read at `currentTime − outputLatency`, with no analysis
  delay at all.
- *One Beat Lead for every tempo source.* `beatLead` is described as the
  microphone's latency, but the clock applies it the same to MIDI clock and a tapped
  tempo, which have almost none. Switching from the mic to the desk's clock moves
  every kick by the mic's delay. Split it into the rig's display lag and a measured
  microphone delay, calibrated by tapping along or by a click played out and heard
  back.
- *MIDI clock* is timed with `performance.now()` in the handler (`useMidi.ts`)
  rather than the message's own `timeStamp`, so a slow frame delays the beat; and
  without a Start message, or after a 400 ms dropout, the pulse count starts on
  whichever pulse came first, up to half a beat off. Use `timeStamp`, and let an
  audio onset or a tap set the phase when no Start has come.

*Measure:* `outputLatency` in `chromaglassDebug()`; a unit test with jittered MIDI
timestamps next to `npm run timecode`; a speaker-to-microphone click on the Mac next
to `film`.

## 14f. Sound and MIDI reach the plate a frame late, through a whole-app render

**Partly shipped** (#211 for the sound; the MIDI fader on 2026-10-11): the ear keeps every reading in a ref, tells React ten times a second, and the plate hears a reading taken on its own frame; a fader is read by the plate on its frame and shown on the desk ten times a second (`npm run renders`). What is open is below. How it was found, built and measured is in [`docs/plan-shipped.md`](docs/plan-shipped.md), under the same number.

*Shipped so far* (#211, #194): the whole-App render on every reading, what `npm run ears` measured of it, and the fix (the frame loop reads the ear itself, React keeps the meters). Story in `docs/plan-shipped.md` §14f (moved 2026-10-29, 19m-2).

Still open here: the reading's two byte arrays are still new each reading (about 60 KB
a second), not reused: a listener may hold an older reading, so reusing them needs the
readers checked first.

## 14g. A knocked cable: the audio interface and the projector do not come back

**Read in the code; what macOS does with the window is inferred.**

- *Audio.* When the input track ends, the handler sets the source to none
  (`track.onended`, `App.tsx`), and `devicechange` only refreshes the list of inputs.
  Plug the interface back in and the plate still plays deaf until someone opens
  Settings; the only sign is "silent" in the desk's audio line. Remember the intended
  input, reopen it when `devicechange` says it is back, and show a loud "input lost"
  on the desk and the phone.
- *Projector.* Automatic sending is skipped while a cast is open (`useProjector.ts`),
  the "send there" chip is hidden while casting, and `openWindow` only focuses a live
  window. Pull the HDMI and push it back, and the projector window has been moved to
  the laptop and out of fullscreen, and the wall shows an empty desktop. On
  `screenschange` while casting, move the window back to the projector; the existing
  next-click refill restores fullscreen.

*Measure:* `npm run shelf` or `npm run music` with a fake stream whose track stops
and comes back; a stubbed `getScreenDetails` with a fake `screenschange` in
`npm run panel`.

## 14h. No internet at the venue

**Shipped 2026-12-17** (#1690, re-carry of #1676): a precache manifest and a versioned cache in the service worker, so the site keeps working when the connection drops mid-show. How it was built and measured is in `docs/plan/log/2026-12/17-14h-site-offline.md`.

**Read in the code.**

- The service worker saves nothing ahead of time (`install` only calls
  `skipWaiting()`, `public/sw.js`); a built file is cached only once it has been
  fetched. So after a deploy, the projector window's code and the song-map worker may
  not be there offline.
- A failed chunk matches `Failed to fetch` on the error screen, whose `startOver()`
  unregisters every service worker and deletes every cache (`src/main.tsx`): offline,
  that turns one missing file into a site that cannot be reloaded at all.
- The fonts come from Google (`src/index.css`), which the worker does not handle.
  *Found building the Mac app (§13 step 1), 2026-09-27:* they do not, anywhere. The
  `@import url(https://fonts.googleapis.com/…)` comes after `@custom-variant`, and
  CSS ignores an `@import` after any other rule, so the build drops it (`dist/assets`
  has no `googleapis`) and Geist and Geist Mono never load: every page shows the
  fallback fonts. `npm run desktop` saw no request leave the app. Serving the two
  fonts from the site fixes the look and the offline half at once; which one the
  designs were judged in is for the owner's eyes.
- Song ID and lyrics fetch with no timeout (`fingerprint.ts`, `lyrics.ts`), and one
  busy flag gates the local fingerprint match, the song-end detector and the remote
  ID together (`useMusicIntelligence.ts`), so a request that hangs on venue Wi-Fi
  stops songs the local library knows from being recognised.

*Fix:* precache every built file on install; never `startOver()` while
`!navigator.onLine`; serve the fonts from the site; `AbortSignal.timeout(8000)` on
both requests and a busy flag of the local matcher's own. *Measure:* extend
`npm run sw` (load, go offline, open `?cast=true`, reload: the app still draws) and
`npm run music` with a stub that never answers.

## 14i. What the wall shows: clipping, banding and the flash guard

**Read in the code; how visible each is is inferred until the lab renders it.**

- *The projector's gain and gamma work on an 8-bit picture.* The output pass's scene
  is the canvas's format (`output.ts`), and the frame is already dithered to 8 bits
  when `pow(col * gain, gamma)` runs (`wgsl/output.ts`). At gamma 0.5 code 1 becomes
  code 16: dark fades jump off black and the dither grows into speckle. Gain above 1
  clips each channel on its own, so saturated colours change hue (orange at 2.2
  turns yellow). Draw the scene in `rgba16float`, dither once in the output pass, and
  roll off with a shoulder that keeps the hue.
- *The camera caps white at about two thirds of the lamp.* With the camera on, the
  plate draws into the camera's scene in the canvas's 8-bit format (`camera.ts`), so
  the light above 1 the plate leaves unclamped for it is clipped anyway, and
  `aces(col * 1.12)` then peaks at 0.83. Oil on Water, Colorful Cosmos and Sunny Side
  Up use it. `rgba16float` for that scene, and/or an ACES scaled so 1 stays 1.
- *The dye reaches the plate in 8 bits and is then magnified.* `packDye` stores
  `sqrt(d/8)` in `rgba8unorm` (`wgsl/pack.ts`), and each texel covers 5.6 screen pixels
  at 512² on 1080p and 11 at 4K, with the closeup multiplying thin-dye contrast about
  ten times. Bicubic smooths between texels but cannot put the lost levels back, so
  slow gradients can terrace. `docs/webgpu-plan.md` calls it "probably gone"; nothing
  measures it. Sample the float fields or pack to `rgba16float`.
- *The flash guard reads screen values, not light.* `luma()` in `wgsl/probe.ts`
  weights the canvas's encoded values, while the guard's thresholds are relative
  luminance, which is defined on linear light. A strobe between 0.85 and 0.95 reads as
  0.08, under the 0.10 flash step, though in light it is 0.16, so bright strobes go
  uncounted; a kick from black to 0.3 reads 0.3 but is 0.07, so dark shows are dimmed
  for nothing. This is a safety item: decode to linear before the weights.
  **Shipped (14i-guard, 2026-11-29):** the probe decodes with the exact sRGB curve,
  continued above 1 on an HDR canvas and clamped at the screen's top, and takes a P3
  canvas to Rec. 709's primaries before it sums (`npm run gpufeat`'s "probe in light").
- *Keystone and corner pins* resample the whole frame bilinearly at the same size
  (`output.ts`), which softens by up to half a pixel and turns pixel-scale grain into
  a fixed pattern. Catmull-Rom (the plate's `textureBicubic`) and the grain after the
  warp.

*Measure:* lab ramps through the output pass at gain 2.2 and gamma 0.6 (largest step
between neighbouring codes, hue drift on colour patches); a flat white plate through
the camera (at least 0.97); a radial dye ramp flat and in the closeup (distinct levels,
widest flat run); flat 0.85/0.95 and 0/0.3 frames through the probe and into
`npm run wall`'s traces; a one-pixel grating through a 5 % keystone.

## 14j. Heat, battery and frames nobody sees

**Read in the code; the thermal behaviour is inferred.**

- *No frame-rate cap.* The loop draws on every animation frame and the readback runs
  in each, so a 120 Hz ProMotion MacBook, a 90/120 Hz Android phone or a 144 Hz
  laptop pays for 120–144 draws a second of a liquid that steps at 60 or 30. Cap the
  draw rate at 60, or twice the step rate when the governor has halved it.
- ~~*A readback every frame, even frozen.*~~ **Shipped with 14ab-3** (#549): the solver
  reads its fields back only after a submit that may have written them.
- *The governor knows nothing of heat.* It climbs whenever frames are fast and
  retried a failed rung every 90 s, forever (`governor.ts`), so a laptop or phone that
  is warming up climbs, drops frames for a second and a half, steps down, and does it
  again every minute and a half. **The doubling shipped with 14aa** (`npm run rungs`,
  "hunting": 38 rung changes in half an hour → 10, the first retry still at 99 s); what
  follows on the phone's ladder, the adapter and a cool setting is still open. Every
  Apple GPU classes as `strong` (`device.ts`), so
  an iPhone opens at 512² and climbs; the phone layout does not touch the ladder; and
  the adapter is always asked for `high-performance`, which wakes the discrete GPU on
  dual-GPU laptops. Cap a phone's climb
  at its starting rung, and consider a "cool / battery" output setting (low-power
  adapter, 30 steps, a capped top rung) that ships with its phone control.
- ~~*The gamepad* is polled every 16 ms with no pad connected (`useGamepad.ts`); start
  the timer on `gamepadconnected`.~~ **Shipped as 14j-gamepad**: `src/hooks/useGamepad.ts` arms its 16 ms poll on `gamepadconnected` (or at mount when `navigator.getGamepads()` already has a pad) and clears it on the last `gamepaddisconnected` (`npm run timers`: 0 timers with no pad, was 1; [`docs/plan-shipped.md`](../plan-shipped.md) §14).

*Measure:* Chromium with `--disable-frame-rate-limit`, draws a second at 65 or fewer
while steps hold; frozen, readbacks a second near 0; `npm run rungs` with a simulated
machine whose capacity sinks, rung changes in ten minutes bounded.

## 14k. Smaller, for the same pass

- *The tablet remote* holds a slider for 50 ms on the tablet and another 50 ms on the
  display, both trailing (`RemoteControl.tsx`, `App.tsx`), then steps the value with
  no easing: at least 100 ms before anything moves. The pad throttles on the leading
  edge with no trailing send, so the end of a flick is dropped. Send the first change
  at once, keep one trailing send, and ease on the display. The cast's audio goes out
  at 30 Hz with no onsets or beat phase, so a network display locks its own kicks.
- *The mouse and fingers on the main canvas* use `mousemove` and `touchmove`, keeping
  the last position, so each frame gets one straight chord and a fast circle is
  flattened. `pointermove` with `getCoalescedEvents` for the path and
  `getPredictedEvents` for the tip (`npm run phone`, and `tools` on the Mac).
- *A check before the show.* Sound moving, projector found and fullscreen, screen
  kept awake, the cache complete, MIDI present, the GPU's rung: every signal exists,
  nothing gathers them. A panel on the desk, and its phone version, with a `panel`
  check.
- *A deploy mid-show can mix versions:* a projector window opened after a deploy runs
  the new build against the old show, and the cast hello carries no build version
  (`castProtocol.ts`). Inferred; send the version and warn on a mismatch.
  **Shipped 2026-12-17** (#1662, 14k): the receiver's hello carries its build (`castBuildTag()` in `src/lib/castBuild.ts`) and the desk names a projector window from another build; see `docs/plan/log/2026-12/17-cast-hello-build.md`.

## 14l. LiquidVisualizer.tsx is one 9,400-line component

**Suggested 2026-09-27 (a review the owner passed on); measured by line count only.** The
show's component holds the WebGPU renderer's lifecycle, the frame loop and its gates,
the pointer, touch and magnet handling, the cast and projector hooks and the debug
surface, in one file several threads edit at once. Split it into a renderer module
the loop drives (no React), hooks for the fingers and the wall, and a thin component,
one piece a PR, each with `lint`, `panel`, `desk`, `phone`, `wall` and the Mac's
`tools` and `qa` green. Not while the file is under active change in other threads.
`React.memo` on the panels only where a render count (the one 14f adds) shows a panel
rendering for props it does not use.

*Found 2026-09-28, not done:* a second reading of the code, this time for what a
stranger on the network, a stale callback or a knocked device does to a set: the show
server, the ear, the desk and the shell, read as the pass above was, against the plans
first. What it found in the recovery paths is `docs/stability-plan.md` S14–S21, the GPU
step's cost `docs/webgpu-plan.md` H2c, the report Worker's limits `docs/crash-plan.md`,
the room's lights, a load-in card and the show kit `docs/rig-plan.md` (R4, R5, R8), and
the checks and the build §19.

## ~~14m. Anyone on the venue's network can drive the show~~
- **14m-guest-2** (S): guests' dyes ignore a locked palette. A guest is offered all 24 dyes even when the desk has
  locked the palette, so they can put a colour on the wall that the locked harmony left out. Their
  dyes could follow the lock.
  - 2026-12-26, #2467: (2026-12-26, no code changed): blocked on (1) wire-shape changes across `server/` and `src/lib/remoteProtocol.ts` (`guest-you` at `server/guests.js:233` / `src/lib/remoteProtocol.ts:678` carries only `n`, `plate`, and `level`, `guests-set` / `GuestsStatus` at `src/lib/remoteProtocol.ts:536,672` carry no palette lock, `src/components/phone/GuestPad.tsx:56,192` shows all 24 `PALETTE` dyes, and `src/app/useRemote.ts:731` indexes `PALETTE[message.dye]`), (2) the relay's guest security filter (`server/guests.js:280`, `server/remote-server.js:943`), which belongs to Claude Code (`docs/handoff.md`, `.agents/rules/server.md`, feed rules) and currently allows any integer `0..255`, and (3) a missing check (neither `scripts/showkey.mjs` nor `scripts/guestpad.mjs` locks the palette or asserts that disallowed dyes are hidden or dropped; `scripts/guestpad.mjs:159` pins guest 1 to `guest-dye-7`). Cleared by Claude Code choosing the wire shape (including whether `From picture` slots `PALETTE_RGB[24..27]` are sent or mapped, and whether only `display` may set the lock), adding relay/display enforcement and `GuestPad.tsx` filtering, and adding locked-palette assertions to `scripts/showkey.mjs` and `scripts/guestpad.mjs`.

- **14m-guest-3** (S): twelve guests share one address (the relay's own cap of sockets per address is sixteen). On a
  venue's Wi-Fi every phone has its own; through the internet tunnel or a second router a whole
  audience is one address and the thirteenth is told the plate is full.
  - 2026-12-26, #2467: (2026-12-26, no code changed): blocked on (1) an owner decision on the per-address cap and DoS trade-off (`docs/plan/14-show-at-the-gig.md:391-393` names no target number, and `server/remote-server.js:358-364` explicitly keeps `MAX_PER_ADDRESS = 16` until "the owner can raise it in a later item if a gig needs it"; raising `GUESTS_PER_ADDRESS = 12` at `server/guests.js:44,216` alone eats the 4-socket headroom for the show's phones, raising `MAX_PER_ADDRESS` lets fewer addresses fill `MAX_SOCKETS = 200` at `server/remote-server.js:365`, and `verifyClient` at `server/remote-server.js:384-392` runs before `hello` so guests cannot be counted separately there without a separate path overlapping `14m-guest-4`; note `14m-tunnel` at lines 397-402 reads `cf-connecting-ip`, so shared-address collisions happen behind a shared venue NAT or second router), (2) the relay guest-admission and socket-cap security boundary in `server/guests.js` and `server/remote-server.js` (left to Claude Code under `AGENTS.md`, `docs/handoff.md`, and `.agents/rules/server.md`), and (3) `scripts/showkey.mjs:279` (`opened === 16`, four `429` refusals) and `scripts/showkey.mjs:499` (`stayed === 12`, `full === 2`) pinning the current caps with no new number specified by the item. Cleared by the owner choosing the cap or path design (keeping show-phone headroom and bounding `MAX_SOCKETS` exhaustion) and Claude Code updating `server/guests.js`, `server/remote-server.js`, and those two `scripts/showkey.mjs` pins (with `review-owed`).

- **14m-guest-4** (M): a venue's own Wi-Fi often keeps guests from the laptop, since it keeps its users apart from each
  other. Guests through the tunnel would need a guest-only path of their own.
- **14m-tunnel** (S, the Mac): behind `npm run tunnel` the server counts each phone by
  `cf-connecting-ip`, so tunnel phones no longer share one address's caps and lock; but
  the upgrade's Origin check assumes the tunnel passes the phone's Host and Origin through
  unchanged, which no cloud session can confirm (`npm run showkey` asks it with the
  headers cloudflared is documented to send). *Measure:* on the Mac, a phone through the
  tunnel joins; if Cloudflare rewrites either header, the check's headers change to match.
- **14m-budget** (S, a trade-off to watch): past 30 wrong keys a minute across every
  address, the server refuses new joins from everyone but the laptop for 60 s. That is
  what keeps a guesser spread over a /48 of IPv6 to about 20,000 guesses a day, so years
  for an eight-digit key; the cost is that a script with a dozen addresses can keep new
  phones out (phones already in, the laptop and its display are untouched). If a venue
  ever meets that, the fix is a longer key for the tunnel, not a looser budget.

## 14p. Show night runs whatever merged last

**Read in the code.** `npm run show` is `npm run update && npm run remote`, and `update`
is `git pull origin main && npm install && npm run build`. `main` takes several
sessions' merges a day, each as soon as its checks are green (CLAUDE.md), and each
deploys to the site. So the laptop at soundcheck builds whatever landed an hour before,
much of it marked "not yet seen on the Mac" in the running order above, and the hosted
site can change under a show that is playing from it. 14k's mixed versions at the
projector are a symptom of this; this is the cause.

*Fix:* a `show-*` tag, cut when the owner has judged a build on the Mac; `npm run show`
checks out the newest tag unless asked for `main`, and prints which; one command to roll
back to the tag before; a Firebase channel that serves the tag, for a show played from
the site; the Mac app (§13 step 1) bundles a tag, not `main`. *Measure:* `npm run show`
in a scratch clone with a tag behind `main` builds the tag's tree; the cast hello's
version (14k) matches it.

## 14q. The room's lights do not follow the wall

*Moved up by §36g (2026-10-27): the old light shows fought the band's own lighting.*

**Read in the code** (the `lights` effect in `App.tsx`; `server/artnet.js`). Every
50 ms the show sends each layer's mean colour and `master = blackout ? 0 : min(1, fill ×
1.6)`: how much dye the plate holds. It does not see the Dimmer, Pacing's fades toward
black (which ride the flash-gain uniform, not a setting), the flash guard, the Mixer's
levels or the output gain. So in Light Show Night the pars stay up through a near-black
scene the wall has faded into, and Blackout cuts them at once while the wall fades over
a second. The colour is a mean, so a magenta-and-cyan plate lights the room grey, the
fault the roadmap names for `sceneSense`. The flash guard does not reach them (14r).

*Fix:* send the master the wall shows (dimmer, pacing gain, blackout's fade, the guard's
gain, the output gain), and the dominant colour rather than the mean, from the probe's
tiles (14r). Fixtures with places, and sACN, are rig-plan R8. *Measure:* a check on the
master the App sends, beside `npm run lights` (which checks the bytes): at Dimmer 0.2,
through a Pacing fade to black and a blackout's fade, the master follows the wall's
brightness within a frame; a two-colour plate sends one of its colours, not grey.

## 14r. The flash guard reads one number for the whole wall

**Read in the code.** `flashGuard.ts` watches the frame's mean luminance (`probeTiles`
folds every pixel into one sum, `wgsl/probe.ts`). The photosensitivity guidance it is
written against counts a flash over a quarter of the screen: a flash of 0.4 over a
quarter of the wall reads 0.1 as a mean, at the line, and a smaller patch never counts.
The separate rule for saturated red is not implemented, and nothing looks at
high-contrast patterns, of which Ferro Maze (a black labyrinth on a white table, 9d) is
the case. The room's lights (14q) are not guarded. And the probe divides an older
frame's sum by the current frame's pixel count (`probe.ts`), so after a pixel-ratio rung
change (1.5× to 1×) one reading is 2.25× too bright and then drops back, which the guard
counts as a flash.

*Fix, after 14i's decode to linear light:* keep the probe's per-workgroup partials as
tiles; luminance and a red ratio per tile, counted over quarter-wall windows; the pixel
count kept with its sum; the same gain on the Art-Net master. No control on the phone,
by design; the guard's line on the desk and the phone names the rule that is holding.
*Measure:* `npm run wall`'s traces with a quarter-wall flash of 0.4 at 5 Hz (counted), a
full-wall red flash (counted by the red rule) and a 1.5× to 1× rung change (not counted).

**Shipped (2026-11-29, re-carried from the Antigravity branch of 2026-11-01 onto the HDR
canvas).** The probe keeps an 8×8 grid of tiles, each its linear R, G, B sums and pixel
count; `FlashGuard.sampleTiles` counts the general rule and WCAG's saturated-red rule over
every quarter-wall window (4×4 tiles at each of 25 offsets), and dims by the worst. The
desk's status line, the Wall panel and the phone name the rule holding. `npm run wall` runs
with no `--owed` (quarter, red and the guard's half of rung all hold); `npm run gpufeat`
holds the probe's tiles (a rectangle lands in its own tile, every pixel counted once) and
its light (past SDR white on an HDR screen, each gamut's own red).
Written ahead of the build (2026-10-31, the Antigravity brief of that day), red on main:
`scripts/wallflash.mjs`'s `tileTraces`, whose header is the contract (the guard's
`sampleTiles(now, tiles)` entry beside `sample()`, per-tile linear R, G, B sums and pixel
counts, `state.rule` and `state.counted`). CI runs `npm run wall -- --owed=quarter,red,rung`;
the PR that ships a line takes its id out of the flag. A control beside each holds on main.
Beside the three, under the same ids, what the tile entry must leave alone (2.5 Hz on the
wall and on a quarter, one hard hit, letting go, a red under the saturation line) and how far
it dims (0.208 for the quarter), after the check's review found a guard that dimmed to its
floor at any movement passed the three alone.
- *14r-2. High-contrast patterns.* (Open.) The guard counts flashes, not spatial
  patterns: a black labyrinth on a white table (Ferro Maze, 9d) or stripes moving across
  the wall are the other half of the photosensitivity guidance, and nothing reads them.
- *14r-3. The Art-Net master's gain.* (Open, held while Art-Net is held.) The guard's gain
  should reach the room's lights' master too (14q).
- *14r-4. The probe's half of the rung line has no check.* (Open.) The `rung` trace hands the
  guard readings that carry their own frame's count, as the contract says the probe will, so
  it passes whatever `src/gpu/probe.ts` does with the readback ring. A GPU line (the probe
  measured across a canvas resize, through the ring, against a frame of known mean) would
  hold the probe's half; until then it is read in review. **Shipped 2026-11-29:** `npm run gpufeat`'s "probe live" runs `measure()` through
  the ring across a 320×180 to 160×90 resize, the first reading after it the big frame's
  landed late, and every reading must be its own frame's mean (the old divide reads 2 there).
- *14r-5. A quarter of the wall is a broadcast screen's window, not a room's.* (Parked,
  future work. The owner chose 2026-11-29 to size the window from the room: wall width and
  nearest viewer distance on the Wall panel and the phone, the window covering a 10° field,
  a quarter of the wall until they are set. Not now: Flash Limit goes default off with a
  warning at the start of shows first.) WCAG 2.3.1 counts flashes over a quarter of any 10° of the visual field;
  ITU-R BT.1702 and Ofcom write that as a quarter of the screen, which fits a TV seen from
  a sofa. A wall three metres wide seen from four metres fills about 40°, so a 10° field
  is about a quarter of the wall's width, and a flash a quarter of the guard's window
  could be over the line for someone close. The 8×8 tiles allow windows of 3×3 (14%) or
  2×2 (6%) tiles too; smaller windows are stricter and dim more shows. Which size, or one
  set by the wall's size and the room on the Wall panel: the owner chose the room.
- *14r-6. HDR flashes above SDR white.* (Read, no check of its own.) On an HDR screen the
  guard's numbers are taken with 1 as SDR white, unclamped above it, so a flash from 0.5
  to 2 counts at its real excursion and the gain it needs is computed from it. Read as
  ITU-R BT.1702-2's HDR rule in candelas (20 cd/m² from under 160) at BT.2408's 203 cd/m²
  for SDR white, the same 0.1 and 0.8. `wall` holds the other side, a P3 red past sRGB's
  (a negative blue, kept); a trace with tiles above 1 would hold this one. The check's
  review found a clamp to 1 barely changes the luminance rule here, since the closed loop
  dims the peak under 1, so it bears on the gain's first estimate more than the count.
- *14r-7. Flash Limit off by default, and a photosensitivity warning at the show's start.*
  **Shipped 2026-11-29.** The owner's call that morning, after the guard went live on by
  default: "we can put a warning at the beginning of shows". `DEFAULT_OUTPUT.flashGuard` is
  false, and a stored wall config carries a version (`OUTPUT_STORE_VERSION`, 2): every config
  saved before says `true` because it was the default when it was saved, so a version-1 one
  is read with the guard off once, and the switch stays where it is put from then on; show
  kits go through the same doors. The warning (`lib/showWarning.ts`, the `showWarning`
  setting, on by default, a show key in `RIG_KEYS`) is a card across the top of the
  title-safe frame for nine seconds as the Live Show goes on air or a take starts (the logo
  melt's edges), white on an 85% black band, drawn by the screen's caption layer and burned
  into the stream's stage. Switches: Settings → Stage → Logo & Titles and the phone's Title
  card. `npm run showwarning`; `npm run wall`'s default line now asks for off at load and on
  once asked. The public claim on pro.html and in the guide says what ships.
- *14r-8. The warning where the stream's stage does not reach.* (Open.) Found shipping 14r-7.
  A take from the Record button is the plate's canvas (`hooks/useRecorder.ts`), which neither
  the caption nor the warning is drawn into, so a film made with Record does not open on the
  card (the screen shows it while the take starts); the projector's own window (a cast or
  second-screen wall) has no caption layer, so a room show with no stream sees it only on
  the desk's screen; and a room show that never goes on air has no edge to put it up at all.
  A Warn button on the desk and the phone, and the card drawn into the recorder's frames and
  the wall window, would close all three.
- *14r-9. A line that the card is in the stream's own frames.* (Open, found 2026-12-06 by
  19ak-37.) `npm run showwarning` holds the card's timing and that the stream hands over the
  composited canvas while it is up, by reading the source; no line decodes a live stream with
  the card on. One exists by accident: before 19ak-37 turned the card off in `liveshow --stack`,
  the Plate source's frames read band (44, 57, 43) under it against the plate's (46, 160, 39),
  on every run from 88c2c5f (#1177). Add it on purpose in `liveshow --stack`: Go live once with
  `showWarning` on and ask the band dark top-centre in the first second, and the film's green
  back once the nine seconds are over; red if the card is missing, never drops, or covers more
  than its band.

- **14r-10** (M, open): other looks put a drum on a light with no rise, and only Wax Glow has a check. Cyberpunk's
  snare on Lamp Hotspot (0.55 deep: the mean light 0.90 times, a tenth or more changed over 38% of the picture), the
  kick on Slit Flash in the slit looks (exposure up to 1.7 times at 0.5), Spark Field's hats on Side Light, Broken
  Signal's kick on Glitch. Read each one's film for one-frame jumps, then hold them all with one check on the
  picture and not on a setting.

- **14r-11** (S, open): Flash Limit never runs in a film render (it draws with the default output), so a film can
  hold flashes the show would have limited. And Flash Limit by design leaves one step a second alone, so it would
  not have softened this one.

- **14r-12** (S, open): a crash report a person saves while a harness has the app open is lost: a check's launch
  saves to its own temporary folder (`SavedFiles.folder`) and the harness deletes it at the end. The owner's report
  of this flicker is most likely gone that way. A report should outlive the launch, wherever a harness made it.

- **14r-13** (S, open): the owner changed the lens and the projector went blank and "takes a while" to come back. Not
  reproduced: classic to anamorphic and back on both walls, no dark frame, longest wait between captured frames
  0.07 s. Not tried: other lenses, the Metal plate (both walls drew the page's plate), or a lens change with a song.
  - 2026-12-26, #2368: most likely the film jobs' relaunches on the wall and not the lens (above); that   path is closed by 13-native-1i. Stays open until 14r-13b reads every Lens Type on the real   wall.
  - 2026-12-26, #2467: most likely the film jobs' relaunches on the wall and not the lens (above); that   path is closed by 13-native-1i. Stays open until 14r-13b reads every Lens Type on the real   wall.

- **14r-13b** (S, open, the MacBook Pro with a projector): every Lens Type changed on the real
  wall, the first within seconds of launch (`docs/plan/needs/14r-13b-lens-wall-mbp.md`).
  - 2026-12-26, #2368: the wall test now needs `CHROMAGLASS_WALL=1` wherever a check's launch is used,   and a build from main after 2026-12-25; the needs file says so.
  - 2026-12-26, #2467: the wall test now needs `CHROMAGLASS_WALL=1` wherever a check's launch is used,   and a build from main after 2026-12-25; the needs file says so.

- **14r-13d** (S, open): the glint and focus passes never compile their scene display on the
  frame while the lean display is in its `behind` mode (`sceneDisplayFor`), and the app keeps
  that mode, so after a prepare that timed out (30 s) with those displays unbuilt nothing ever
  builds them and the two passes stay off for the session. Read in the code, not measured. The
  projector lens deliberately does not copy that rule, for this reason.

- **14r-13e** (S, open): a failed pipeline is remembered until `resetFailures()`, and the plate
  falls back without saying so. A lens (or glint, or focus) that stays off because its pipeline
  failed should say it once in the black box, so a report from a show names it.
  - 2026-12-26, #2467: looks done: `markFailed` in `src/gpu/kit.ts` logs each pipeline that fails.

- **14r-13f** (S, open): nothing the app writes says which screen each of its windows opened
  on, or when, so a day later a report about the wall could only be matched to launches by
  their start times. One line in the app's own log at each wall open and close (the screen's
  size and refresh, the time, whether the launch was a check's) would have settled this in a
  minute; the system's display log does not last a day.

- **14r-14** (S, open): with the wall up, a film's render shows the wall each picture twice (586 to 600 of about 1195
  readings equal the one before, both walls). Not known: whether the live show does it too.

- **14r-15** (S, fixed here): any gated cord's reading dropped in one step at a softer hit during a harder one's fall
  (`CordGate`). Seen on the projector as the 6.2% fall above.

- **14ae-4c** (S, open): `npm run layout` is red on main (4ab5b67, 107/108) on "the plate preview
  and the Save button are the same box on Perform, Sequence and Setup": at 1280×800 the plate
  starts at y 222 on Setup and 186 on Perform, so changing tab moves the picture by 36 px.

- **14g-1f** (S, open): nothing on the Sound panel says the input is humming. A steady 50 or 60 Hz
  family 10 dB or so under the music costs the kicks, and the level looks healthy meanwhile. Say it
  as the clipping is said, and try whether the ear can let a steady hum go before it looks for a kick.

- **14ab-5b** (S, open): `npm run framegroups` loses its device in a cloud session ("A valid external
  Instance reference no longer exists"), on main's own code as well, so there it reads nothing.
