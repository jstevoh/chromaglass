# A gadget pairs with the show and plays what it was let
Ships: 61a-2

The show server now has the `device` role of `docs/link.md`. Gadgets are off until the laptop turns
them on. A gadget asks and shows four digits, the performer allows it to listen or to play, and it keeps a
key for next time. What it sends goes through the assistant's own guard: each dial in its range, four dials
and ten gestures a second each, one look change in four seconds, the performer's hand always first,
nothing of the room's. A phone can neither turn gadgets on nor allow one. The page is never sent a key.
Connecting one needs Home or Pro, and a licence that goes takes the gadgets with it.

`npm run devicelink`: 0 passed and 2 owed before; now 144 passed and 1 owed (the feed), in 100 s. 118 are
the role's own lines, nine of them new here (a bad link, a reset board, a stranger told No three times),
and 26 are rules taken out of a copy of the server in turn, each of which fails its own line.

A gadget's glide goes at an even rate, not the assistant's slow start and stop. A knob sends where it is
four times a second, and an eased move starts from rest each time: a hand turning at a steady 4 a second
was followed at 2.0 to 5.7. Now it is 3.8 to 3.9. The assistant's glides are as they were.

No screen changes, so there is no phone version: turning gadgets on and allowing one, on the desk
and on the phone, is 61a-6. Until then nothing in the app can switch them on.

## Notes
- **61a-3**: allowed gadgets are `devices.connected()` and each one's socket `devices.socketOf(id)`; the page already sends its full
  reports while one is connected (`useRemote`, `gadgetCount`). Take `feed` out of `--owed`.
- **61a-6**: the page gets `device-list` and sends `devices-on`, `device-allow`, `device-refuse`,
  `device-mode`, `device-forget` (`remoteProtocol.ts`). Only the display may; a phone's screen has to go through it.
- **61c-1**: free to start.

## Found
- `play` and `stop` of the sequence are paced as dials and not held by the look gap, so a gadget that
  alternates them can change the look up to twice a second. The contract says so today; 61a-6 or a
  version 2 could hold them too.
- The Electron app's list of gadgets is not carried to the native Mac app by the handover
  (`Handover.swift`), so a gadget paired there pairs again. None are paired yet.
