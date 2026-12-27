# A gadget pairs with the show and plays what it was let
Ships: 61a-2

The show server now has the `device` role of `docs/link.md`. Gadgets are off until the laptop turns
them on. A gadget asks and shows four digits, the performer allows it to listen or to play, and it keeps a
key for next time. What it sends goes through the assistant's own guard: each dial in its range, four dials
and ten gestures a second each, one look change in four seconds, the performer's hand always first,
nothing of the room's. A phone can neither turn gadgets on nor allow one. The page is never sent a key.
Connecting one needs Home or Pro, and a licence that goes takes the gadgets with it.

`npm run devicelink`: 0 passed and 2 owed before; now 157 passed and 1 owed (the feed), in about 100 s. 125 are
the role's own lines, sixteen of them new here (a bad link, a reset board, a stranger told No three times),
and 32 are rules taken out of a copy of the server in turn, each of which fails its own line.

A gadget's glide goes at an even rate, not the assistant's slow start and stop. A knob sends where it is
four times a second, and an eased move starts from rest each time: a hand turning at a steady 4 a second
was followed at 2.0 to 5.7. Now it is 3.8 to 3.9. The assistant's glides are as they were.

A second reader found seven faults before it merged, all fixed and six of them held by a line. The worst: one
message from any paired gadget, even one that only listens, ended the show server (`String()` of an
object with a `toString` in it). Also: with nobody else listening the page fell silent when the last gadget left, so
a fader moved by hand lost to the glide the gadget had started, for up to 30 s. The page now goes on
reporting for 40 s. A hand moved while a gadget was calling again was missed. A gadget could send without
limit (now 1,000 messages a second, then it is out), a stranger could put new digits on the desk 1,700
times a second (now ten asks given up in a minute, and the page told four times a second), and a gadget that left levelled a
tilt the performer had made since. The gadgets' keys being written were not git-ignored.

No screen changes, so there is no phone version: turning gadgets on and allowing one, on the desk
and on the phone, is 61a-6. Until then nothing in the app can switch them on.

## Notes
- **61a-3**: allowed gadgets are `devices.connected()` and each one's socket `devices.socketOf(id)`; the page already sends its full
  reports while one is connected (`useRemote`, `src/lib/gadgetsHeard.ts`). Take `feed` out of `--owed`.
- **61a-6**: the page gets `device-list` and sends `devices-on`, `device-allow`, `device-refuse`,
  `device-mode`, `device-forget` (`remoteProtocol.ts`). Only the display may; a phone's screen has to go through it.
- **61c-1**: free to start.

## Found
- **61a-10** A hand on a dial inside a gadget's glide (S, after launch): a hand that moves a dial to somewhere on a gadget's glide's own way is taken for the glide's echo and does not stop it,
  as with the assistant's (44d-4). A gadget glides more often, so it will be met more.
- **61a-11** Play and Stop from a gadget count as look changes (S, after launch): `play` and `stop` of the sequence are paced as dials and not held by the look gap, so a gadget that
  alternates them can change the look up to twice a second. The contract says so today; 61a-6 or a
  version 2 could hold them too.
- **61a-12** Paired gadgets come across to the native Mac app (S, after launch): the Electron app's list of gadgets is not carried to the native Mac app by the handover
  (`Handover.swift`), so a gadget paired there pairs again. None are paired yet.
