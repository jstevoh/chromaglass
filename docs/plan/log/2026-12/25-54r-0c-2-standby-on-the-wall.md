# 54r-0c-2: the stand-by card on the wall and the projector window

Ships: 54r-0c-2

What was missing. Stand by swapped the show for its card on the live stream only. In a room, where
the shows are now, the press did nothing anybody could see, and with no stream up it was refused.
The owner's assistant could not press it at all.

What changed. One press now lays the card over every wall that shows the plate, with or without a
stream: the projector window and network displays draw it as a looping video over the plate, and the
Mac app's own Metal projector plays the same clip natively in a layer above its picture. The press
is on the desk's wall test bar, on the phone (the Draw screen's projector chips, and a pill that
stays in reach on every screen while the card is up), in the Load-in card and Live Show panel, on
OSC as before, and in the assistant's `show_action` as `standby-on` and `standby-off`.

What it does, decided here:

- The show keeps running under the card, so taking it off is instant and the ear stays locked.
- The card is silent in the room. Its own sound still goes to the stream, as before; a second track
  from the projector's laptop on top of the house's music would be a fault, not a feature.
- Blackout and the dimmer do not darken the card. They dress the show; the card stands in for it.
- The photosensitivity warning draws over the card on web walls: a warning is never covered.
- The engine's own stand-by, raised when the graphics device is lost, puts the card on the wall too
  and takes it off when the plate holds. The room used to see a frozen or black wall there.
- An assistant in Play mode is refused the card, as it is refused Blackout; Full mode may press it.
- A Mac app older than this build has no such door in its bridge and is sent nothing, so an old app
  under the new page behaves as it did.

- The notices to whoever runs the show ("The show window was closed", "gone quiet", the blackout
  caption) go under the card. The card is up because something is being put right, and a room should
  read the card and not the fault.

What it measured. `npm run wallcard` (new): the real cast page photographed, in the projector's
window and in a receiver. The card is off before the press; pressed, the whole card is on the glass
(75.0% of it, 4:3, centred, the other 25.0% black, nothing of the show); let go, the show is back at
100.0%. The press is the show's own, through the hooks App() uses, to a window the show opened; a
wall that joins with the card up shows it, and one whose show reloaded lets it go. A review of the
first version found it would have stayed green with the press unwired, so each wire was then cut in a
copy: the press, the state sent to a receiver as it joins, the state sent to the projector's window
as it joins, and a notice put back over the card each turn it red. `macshell` reads the Metal wall:
up within two seconds, on top, over the whole wall, its picture whole and centred, the clip running
and the show still presented under it. `assistant-projector` presses both words from an assistant
and is refused in Play mode. `liveshow` (51 of 51), `remotedelta` (36 of 36), `showwarning` and
`panelkinds` (21 of 21) are green. `panel` reads 283 of 284 on this branch and on `main` alike: the
one red line is "two hundred random looks reach nearly every house liquid", 51 of 57 on both.

## Found

- **54r-0c-2a** (open, S): Stand by has no action in the MIDI map, so a controller button cannot
  press it; the desk, the phone, OSC and the assistant can. A show played from a controller wants it
  beside Blackout.
- **54r-0c-2b** (open, S): what a video layer over a 4K Metal wall costs in frames is not read. The
  plate goes on being presented under the card, so the show should come back at full rate, but the
  seconds while the card is up have no number on the show Mac
  (`docs/plan/needs/54r-0c-2-card-on-the-wall.md`).

## Notes

- **54r-0c-3**: the rehearsal's try of Stand by should be made in the room as well as on the stream.
