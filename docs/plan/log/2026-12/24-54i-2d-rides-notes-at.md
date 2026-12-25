# 54i-2d: fader rides and struck notes land at their own time

Ships: 54i-2d

**What was wrong.** Input Delay (54i-2) holds every gesture to the time the hand made it plus the
delay, so the plate answers a press after the same wait every time instead of whenever the message
happened to arrive. Three kinds of input were still drawn on arrival. A struck note: `noteStruck`
and `fireEnvelopes` took no stamp, so at Input Delay 40 a pad's gesture waited for its own time
while the envelope the same press struck fired when the message arrived, tens of milliseconds
ahead of it, and a note's voice (`noteVoice`) did the same. A MIDI fader or knob: `setSetting`
took no stamp, so each position of a ride was drawn the frame after it arrived, with the main
thread's lateness in it. A phone fader: its `patch` was not a hand, so it left the phone
unstamped, waited in the display's 50 ms batch and was applied on arrival. A ride cannot simply
join the gestures' line: it is a value over time, not an onset, and what has to be kept is every
position, in order, each as late as the others.

**What changed.** A struck note and a note's voice go on the same held line as the gestures
(`actAt` in `src/engine/heldGestures.ts`), so one press's strike and gesture land in the same frame
in the order the hand made them. The stamp is carried the whole way: `useMidi` hands the MIDI
event's `at` to `noteStruck(velocity, source, at)`, `useControllers` hands it to the plate's
`fireEnvelopes(velocity, source, at)`, and across the worker hop `plateWorker`'s `command(c, at?)`
posts it as the message's `at` and `workerHost` hands it to `acts.fireEnvelopes` and
`acts.noteVoice`. A fader ride has a held line of its own in `src/lib/ride.ts`:
`SettingRide.write(key, value, at?)` holds each write until its stamp plus the Input Delay, and
`lay`, the plate's read at the top of each frame, lands what is due, so the plate draws every
position of the ride in order. `useMidi`'s bound faders and knobs pass the event's `at` through
`setSetting(key, value, at)` to the app's `rideSetting(key, value, at)`. The phone's `patch` is
now a stamped send: `RIDE_MESSAGES` in `src/lib/relayClock.ts` names it beside the hands, so
`stampHand` puts the relay clock's time on a controller's patch, and the display's `patch` case in
`src/app/useRemote.ts` asks `rideOfPatch` whether the patch is a ride (only finite numbers, at an
Input Delay above 0) and sends a ride's keys to `rideSetting` with the mapped stamp. Every other
patch, and every patch at Input Delay 0, stays on the 50 ms batch as before. A cast receiver is
told the settings when a fader is written and never again when a held write lands, so the cast
feed reads ahead of the held line (`ahead` in `src/lib/ride.ts`, `ridePlate.cast`) while the desk
and the wall read the held view. At the default, Input Delay 0, nothing is held and every path
behaves as it did.

**Measured.** `npm run inputstamp`, on its model of the main thread's lateness: a fader ride drawn
on arrival, as it was, lags mean 15.4 ms with a 5–95% spread of 25.1 ms (5.1..30.2); stamped at
Input Delay 25 it lags mean 33.4 ms, spread 15.1; at 40, mean 48.4 ms, spread 14.8 (41.0..55.8);
at 60, mean 68.4 ms, spread 15.0. What is left of the spread is the frame. A ride lands each
position 40 ms after it was made, in order, and every position is drawn at every delay. A struck
note waits for its own time (stamp + 40), a pad's strike and gesture with one stamp land in the
same frame in the order made, strikes among gestures land in the order the hands made them, a late
or unstamped note is not lost, a full line (256 held) loses nothing, and on the fixed clock of a
render nothing is held. Ten source-wiring lines hold each hop to passing the stamp on. Written
first and seen red: the ride lines against main's `ride.ts` 12 FAIL, the note lines against main's
`heldGestures.ts` 9 FAIL, the wiring lines with no stamp carried 12 FAIL, and for the phone and
the cast `npm run remotestamp` 7 FAIL and `npm run inputstamp` 8 FAIL; all ok after, 78 lines in
`npm run inputstamp` and 70 in `npm run remotestamp`. `npm run inputstamp -- --break`, which
drops the stamps, turns 17 lines red (3 hit lines, 9 ride lines, 5 note lines).

## Found

- **54i-2d-touch** (S, Claude, open) *A phone fader is stamped at the send, not at the touch.*
  `RemoteControl.tsx` sends its `patch` with no time of its own, so `stampHand` stamps it when it
  is sent; `send(message, at?)` already takes a touch event's `timeStamp` (54i-2g). Pass it, and
  add the patch to the stamped sends `npm run touchtime` lists.
- **54i-2d-mixed** (S, Claude, open) *A phone patch with more than numbers lands on arrival.*
  A tile that sets a toggle or a pick beside a number goes whole through the 50 ms batch, numbers
  included. Split it: the numbers to the ride with the stamp, the rest to the batch.
- **54i-2d-batch** (S, Claude, idea) *At Input Delay 0 a phone fader waits in the 50 ms batch.*
  A numbers-only patch could go straight to the ride at any delay (V1 latency). Held back here
  because it changes what the default does: its own PR, with its own measure.
- **54i-2d-daw** (S, Claude, open) *A DAW slot's move carries no stamp.* `onDawSlot` writes the
  ride unstamped, so at an Input Delay above 0 it is held the delay from its arrival. If the
  bridge's line carries a time (13.7b-hostfirst), hand it on.
- **54i-2d-osc** (S, Claude, open) *An OSC or Art-Net setting is an unstamped patch.* Only hands
  get the relay's `at`. OSC has a timetag (`oscHandAt`); Art-Net has none and can only be stamped
  on its arrival at the relay.
- **54i-2d-worker** (S, Claude, open) *A held ride reaches a worker plate a frame and a hop late.*
  The page's `rideFrame` lays the ride each page frame and posts the overlay, and the engine
  applies it on arrival. Send the writes with their stamps and let the engine's own line hold them
  (V1 latency; the native app's engine runs in the helper).

## Notes

- **54i-2d** Phone: the phone version is the stamped `patch` itself (`src/lib/relayClock.ts`, sent
  through `useRemoteLink`'s `send`); no file under `src/components/phone/` changed.
  `npm run phone` in a cloud session read 143 ok and one FAIL ("portrait: the plate fills the
  screen and keeps 67% of it or more", 66% of 800 points) and then stalled on a tap of the
  Reagent bottle under More › Tabs; main at 82fe2b1 read the same line, count and stall in the
  same container, so the red is main's and not this change's.
- **54i-2d** The ride's line: an unstamped write at an Input Delay above 0 is held the full delay
  from its arrival; a write whose time has already passed lands at once; a full line (256) lets
  everything held go, in order; Input Delay turned to 0, or a fixed clock, releases everything at
  the next frame. Somebody else's edit to a key (a preset, the desk's slider) takes the key back at
  once, and the write it dropped never lands.
- **54i-2d** Not checked: two sources riding one key with stamps out of order (as written, the
  plate keeps the previous value until the key's last held write is due, then rests on the value
  written last); a key's first held write during a look fade (the plate may draw the settings'
  value for that key for at most 80 ms); a mixed patch and a ride of the same key within 50 ms
  (when the batch fires, its older value is somebody else's edit to the ride and takes the key
  back until the fader moves again).
- **54i-2d** The display reads Input Delay for `rideOfPatch` from React's settings, which can lag
  a ride of Input Delay itself by up to 100 ms. Harmless: the ride's own line is what holds, and it
  follows a ridden Input Delay at once.
- **54i-2d** `layerCount` is kept out of the ride's overlay (`useWallLook.ts`) and lands at the
  flush, as it did before this PR.
- **54i-2d** What a held ride feels like under a real hand waits on the owner:
  `docs/plan/needs/54i-2d-ride-feel.md`.
