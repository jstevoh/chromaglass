# 54i-2b: the phone remote's and OSC's hands stamped into the same line as MIDI

Ships: 54i-2b

**What was wrong.** Input Delay (54i-2) holds a gesture until its stamp plus the delay, but only
MIDI carried a stamp. A tap on the phone remote reached the plate whenever the Wi-Fi delivered it
and the page's handler ran, and an OSC hit whenever its datagram arrived, so on those two hands
the delay steadied nothing: the lag still wandered with the network. The phone's clock is not
the laptop's, so its `performance.now()` means nothing on the display, and the OSC bundle's
timetag was read and thrown away.

**What changed.** Every `at` on the wire is now on the show server's clock. Each page pings the
server (`clock-ping`, answered to that page alone with `clock-pong`, the server's
`performance.now()`), eight in a burst then one every two seconds, and `src/lib/relayClock.ts`
keeps the offset of the fastest of the last 16 round trips (NTP's own choice: the fastest trip
has the least room for one-sided delay), trusted only under 100 ms. `useRemoteLink`'s `send`
stamps a controller's hands (`HAND_MESSAGES`: blow, drop, spray, pour, press, finger, magnet,
pad-hold and the rest) with `at` on that clock, which covers the phone remote without touching
`RemoteControl.tsx`; `useRemote` maps it back with the display's own offset, `trustStamp`s it,
and passes it to `applyGesture` and to a pad's `padDoor.hit`. On the server, `readOsc` keeps a
bundle's timetag (unix ms; none for "immediately"; an inner bundle's tag wins), and blow, drop and
press arriving over UDP get `at` = arrival minus the tag's age when the age is under a second.
An old server never answers the ping, so the clock stays unknown and every hand lands as before.

**Measured** (`npm run remotestamp`; the real server for the wire, then 40 early taps while the
phone's clock is still unknown and 2000 taps 123 ms apart over modelled Wi-Fi, 2 ms + exp(3 ms)
each way, one in eight +8–35 ms, one in a hundred +40–150 ms, the phone's clock 912 s off and the
display's −4 s, each tap stamped by the shipped `stampHand` and mapped by the shipped `handAtOf`,
through the real `makeHeldGestures`): real pongs through the real server map a drop back to within
0.00 ms; the first stamped tap goes out 60 ms after the first ping; worst mapping error 2.01 ms.
Today: mean 24.3 ms, 5–95% spread 39.3 ms. Stamped at 25 ms: spread 22.5, 90.1% within a frame of
the delay; at 40: mean 49.2, spread 15.5, 96.5% (today 8.0%); at 60: mean 68.6, spread 15.0 (the
frame's own quantisation), 97.9%. An unstamped early tap is held from its arrival, as before.
`--break` (the display's `handAtOf` gives nothing) reads spread 40.0 at 60 and fails 7 lines; a
`handAt(message)` taken out of one hand case in `useRemote.ts` fails the source line. The OSC part
sends a bundle tagged 30 ms ago, an immediate drop, a loose press, a bundle tagged half a second
ahead and a tilt to the real server's UDP port and reads the `at` each reaches a display with.

## Found

- **54i-2d** (S, Claude, open) *Fader rides, settings patches and note commands still land on
  arrival.* `fireEnvelopes` and `noteStruck` take no stamp; a phone fader ride or a settings patch
  is not a gesture through `applyGesture`. Each needs its own held line (a ride is a value over
  time, not an onset) before it can share the delay.
- **54i-2e** (S, Claude, open) *OSC tags in the future land at arrival.* A tag ahead of now (an
  app that schedules ahead) is laid at once rather than at its time; honouring it means a hold
  longer than Input Delay. Also `scripts/dawbridge.mjs` has its own `readOsc` that drops tags.
- **54i-2f** (S, Claude, open) *The gamepad path (`useControllers.ts`) has no `at`.* The Gamepad
  API's `timestamp` per pad poll could be one.
- **54i-2g** (S, Claude, idea) *The phone's own touch time.* The stamp is taken in `send`, after
  the phone's handler ran; `event.timeStamp` from the touch would take the phone's own handler
  lateness out too.

## Notes

- **54i-2b** Tilt and the screen pointer drag stay undelayed on purpose: tilt is a held pose, not
  an onset, and a finger dragging on the glass it sees has to feel the glass at once. The Wi-Fi
  model is a guess until a reading on the owner's network
  (docs/plan/needs/54i-2b-wifi-latency.md).
