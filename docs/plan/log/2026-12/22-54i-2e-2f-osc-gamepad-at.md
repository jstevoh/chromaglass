# 54i-2e, 54i-2f: OSC tags ahead of now held to their time, gamepad presses stamped by the pad

Ships: 54i-2e, 54i-2f, 13.7b-hostfirst

**What was wrong.** Input Delay (54i-2) holds a hand until its stamp plus the delay, and 54i-2b
put the phone and OSC on that line. Two hands were still off it. An OSC bundle tagged ahead of now
(a sequencer or show app that schedules a cue early so the network's wander stays off the beat) was
broadcast the moment it arrived: OSC 1.0 says a bundle is dispatched at its time, and we laid it
early by its whole lead. And a game controller's blow or drop had no `at`, so it was held from the
16 ms poll that happened to find it, not from when the pad reported the press.

**What changed.** `server/osc.js` `oscLeadOf(time, unixNow)` gives how far a tag is ahead, 0 when
it is not ahead or is a second or more ahead (the same one-second bar `oscHandAt` uses for a tag's
age: a lead that long is a wrong clock, laid at once rather than holding the show). The UDP handler
in `server/remote-server.js` holds every message of such a bundle, cues and settings too, so a dye
before a drop keeps its order, and broadcasts it at its time with `at` = arrival + lead, the due
time on the server's clock; the display's own Input Delay adds on top, and the wire does not change.
At most `OSC_HELD_MAX` (256) wait at once; past that a message lands at arrival. `useGamepad` hands
the pad's `Gamepad.timestamp` (page clock, the time of the pad's last report) to the host as each
gesture's `at`, and `useControllers` passes it to `applyGesture`, where `trustStamp` keeps or drops
it as it does every other hand's.

**Measured.** `npm run remotestamp`, part 3, against the real server over UDP: a bundle tagged
200 ms ahead [dye, drop] reached the display 200.9 ms after it was sent, in order, its drop stamped
200.29 ms after the send (bar 200 ± 2.7) and arriving 0.4 ms before its stamp; a bundle two seconds
ahead was laid 20.9 ms after the press sent before it. The same test against main's server: 5 FAIL
(order blow,drop,press,dye,drop,blow,tilt; the held drop 0.7 ms after send; no due stamp).
`npm run timers`: a pad reporting at 1234.5 then 1390, polled at 1250 then 1400, laid 4 of 4
gestures with the pad's time (0 of 4 with the `pad.timestamp` argument taken out: 4 wrong); a read
in remotestamp goes red when `useControllers` drops `at`. `npm run dawbridge -- --node`: 35 ok,
with four new host-first lines (13.7b-hostfirst): the display is told of the second plugin
(`daw.instances`) while still following the first; `daw-follow` from a phone, an unknown id or none
moves nothing; from the display it switches (the new plugin's slots pass, the old one's stop, the
new one is sent the names); a plugin not followed leaves the list on its own `bye`. Taking the
`from === 'display'` test out of `daw-follow` turns two of them red.

## Found

- **54i-2e-skew** (S, Claude, idea) A sender whose clock runs a little fast (under a second) now
  has its every tagged message held by that skew, where before it landed at arrival. A sender
  that tags "now" from its own clock and runs 300 ms fast lands 300 ms late. No way to tell skew
  from a real schedule from the packet alone; the MBP reading in
  `docs/plan/needs/54i-2e-osc-ahead-mbp.md` says whether real senders do this.
- **54i-2e-cap** (S, Claude, idea) Past `OSC_HELD_MAX` held messages a tagged one lands at
  arrival; no line drives that path yet (remotestamp only bounds the constant). A line that sends
  257 tagged messages and reads the 257th's arrival would.

## Notes

- **54i-2e** Its note that `scripts/dawbridge.mjs` "has its own `readOsc` that drops tags": left as it
  is, on purpose. It is written from the spec rather than borrowed from the server so the two
  check each other, and it reads only what the server sends the plugin (loose `names` messages);
  `docs/dawbridge.md` has no bundles or tags, and the transport's timing rides in its `ahead`
  argument.
- **54i-2f** Phone: no phone file changes. The phone remote's hands were stamped in 54i-2b; neither the
  gamepad (a laptop's pad) nor OSC reaches the phone layout.
- **13.7b-hostfirst** Its need file is deleted: its lines are in `scripts/dawbridge.mjs`.
