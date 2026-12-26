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

## Notes

- **38h-16bk** The owner's pick is in, so its needs file is gone. The film of the opened app, before
  and after this merge, is owed (`docs/plan/needs/38h-16bk-opened-show-film.md`).
- **38h-16ap** With Glow at 0.5 the lab reads small bubbles (0.7 to 0.8 mm) at about 0.3 of the
  brightness of the liquid beside them, against 1.3 with the dial at 0, so they look like dark
  specks. Its fix is a pull request of its own and goes in before this one.
