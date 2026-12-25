# 59-37: Lava Lamp's bulb read on the projector, and warmed slower still

Ships: none

The reading that need 59-37-lava-wall-mbp asked for: the native app on the projector, 3840x2160 at 60 Hz, 20 s of the
steady song rendered with the wall up, the page's own reading of the mean light at every frame it drew.

- **Before the fix** (0.25 deep, no rise). Page's own wall: 28 jumps over 5%, the largest +51%. Metal wall: 30, the
  largest +51%. With the kick's cord off Wax Glow and nothing else changed: 1, on the fourth frame, as the render
  starts. Live with no song neither wall jumped once, so the wall's own path adds none. Flash pairs in the worst second,
  whole frame: 0 at a tenth of full white, 0.5 at a twentieth (from the captures, which ran at only 10 to 25 frames a
  second, so a pair shorter than that is not in them).
- **After it** (0.1 deep over 0.15 s): 4, the largest on a kick +6.5%. One is the render starting (+16%), two are
  kicks (+6.5% and +5.5%), one is a fall of 5.4% at 11 s. Two kicks were still over the 5% the
  need asked for.
- **Why those two.** With the wall up during a render the picture there changed on every second frame, so each step
  held two frames of the rise. The film itself changes on every frame (3600 of 3600). A projector on a 30 Hz link shows
  the plate the same way, live, and the show's projectors are not known until the day.
- **Now** the rise takes 0.25 s, the slow end of what a filament takes. Read there: 2 of 1207 over
  5%, one the render starting (+14%), the other the fall at 11 s (-6.2%). The largest step up on a kick is 4.5%.
- **The fall at 11 s** was the cord's own envelope (`CordGate`, `src/lib/areaCords.ts`), for every gated cord and not
  only this one: a softer hit that opened the gate while a harder one was still falling took the softer height at once.
  Now the fall goes on at the harder hit's pace until it meets the softer height. `npm run areacords` has the line: a
  hit of 0.5 behind a hit of 1 dropped the reading 0.214 in one step, now 0.048, which is the release asked for.
  Read on the projector with the fix in (5:00 PM PT, 1198 readings after the render's start): none over 4%, largest
  step up 3.6%, and the 6.2% fall is now a run of falls of 1.3 to 1.5%.
- `npm run soundpatch` 6 counts at 30 frames a second, not 60, against the same bar of 2% of the bulb's rest in a
  frame: 0.15 s fails it at 3.0%, 0.25 s passes at 1.8%. A hit still moves the bulb 13%; at the worst tempo 1.5
  flash pairs a second, was 1 (three is the rule's limit).

Not read: the projector's own light. A capture is the picture sent to it, not the wall, and its dynamic contrast can
add steps of its own.

## Found
- **14r-13** (S, open): the owner changed the lens and the projector went blank and "takes a while" to come back. Not
  reproduced: classic to anamorphic and back on both walls, no dark frame, longest wait between captured frames
  0.07 s. Not tried: other lenses, the Metal plate (both walls drew the page's plate), or a lens change with a song.
- **14r-14** (S, open): with the wall up, a film's render shows the wall each picture twice (586 to 600 of about 1195
  readings equal the one before, both walls). Not known: whether the live show does it too.

- **14r-15** (S, fixed here): any gated cord's reading dropped in one step at a softer hit during a harder one's fall
  (`CordGate`). Seen on the projector as the 6.2% fall above.

## Notes
- **59-37**: read on the projector's picture, need file gone. The kick turns the bulb up a tenth over a quarter second.
  The owner has since set Lava Lamp aside for the shows ("we can come back to it later"); this is ready for when it returns.
