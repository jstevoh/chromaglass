# 38h-16ap, 38h-16bk: a show opens with quieter bubbles

Ships: 38h-16ap, 38h-16bk

The owner's verdict was that the bubbles are too distracting, and of the four takes filmed on a
real GPU (`26-quieter-bubbles-film.md`) the owner picked the one with both dials up. So a show now
opens with Bubble Glow at 0.5 and Bubble Tint at 0.7, on the desks and the phone alike. Both
stop where a real projector and a real wet glass stop, and both still go down to 0, which is the
old picture.

On that film, at show size, the bubbles stood out from the liquid beside them by 32.3 (rms step in
L*) before and 22.3 with both up, 31% less; the ten biggest by 39.4 and 20.3, 48% less.

What a saved look does. A saved look keeps every setting, so one saved while the dials opened at 0
says 0 without anyone having chosen it. Read from before preset version 8, a dial that is 0 or
missing takes the new default and one that was turned up keeps its value; from version 8 on, a 0
is a choice and stays. Set lists read their looks the same way. No look the app ships sets either
dial, so all of them open quieter. `npm run setlist` holds this with five new lines (31 of 31).

The five bubble checks measure what one dial or one law does, starting from a bubble with both
dials off. "Off" was never said: it was the default they inherited. With the new defaults that
start moved and all five went red. Each now says both dials are 0 in the pictures that need it, which
is a change to what a check is given, so it was put to the owner, who said yes. No limit and no
expected answer changed, and with the start said out loud all five pass.

Four more checks draw a bubble without saying so, and were found by running every lab check that
puts a bubble on the plate: `closeupdepth` (1 line red, the middle 0.689 of the lamp where bare air
reads 0.961), `bubbleraft` (3 lines red, 10 of 10 on main), `guidelight` (10 red against the 6 it is
owed) and `airlens` (7 red against 3 on main). Asked again, the owner said yes to the same start for
these. With it `closeupdepth` and `bubbleraft` pass whole, and `guidelight` and `airlens` are back to
the lines that were red before this change.

## Notes

- **38h-16bk** The owner's pick is in, so its needs file is gone. The film of the opened app, before
  and after this merge, is owed (`docs/plan/needs/38h-16bk-opened-show-film.md`).
- **38h-16ap** Glow at 0.5 alone turned bubbles of 0.7 to 0.8 mm into dark specks. The fix (38h-16ce)
  went in first, and with both dials at their new values bubbles of 0.4 and 0.6 mm keep 0.79 and 0.71
  of their light (`npm run bubblethrough`).
