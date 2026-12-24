# 59-37: Lava Lamp's flicker, read on the projector's own picture
Need: mac
Mac: mbp
Item: 59-37
Run: `CHROMAGLASS_WALL=1` with the native app on Lava Lamp and a steady song, projector plugged in, under maclock; `screencapture -v -D 2 -V 60 wall.mov`; then `npm run watch -- wall.mov`, and the mean light of every frame
Waits: no one-frame jump of the picture's mean light over 5% on a kick, no part of the picture past three flash pairs in any second
Added: 2026-12-24

The cause was found in the look's films and in the lab, not on the wall. Still to read, from a capture of the
projector's screen at 60 frames a second with Lava Lamp on it:

- the same song with and without the kick's cord on Wax Glow: the one-frame jumps should go with the cord;
- whether the wall's own path adds any (missed or repeated frames, a blank when the lens changes), on the
  web-view wall and on the Metal wall;
- flash pairs a second at a tenth of full white and at a twentieth, since a projector on a small wall is bright.

The capture is queued (2026-12-24). Whoever reads it writes the numbers in a log entry and deletes this file.
