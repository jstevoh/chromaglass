# 59-50b: Soap Film keeps its bands, by a dial on the music's push and the film's own colour

Ships: none

The owner on the film of 59-50's colour fix (2026-12-25): "This is soapy and cool - but the
original version had more and better shapes/textures as well. This is washed out a little". And of
Black Card, which copies Soap Film: "Black card has the shapes blending together a lot. Is that
intentional?" It was not.

What the app's films showed (the MacBook Pro, the Mac app, the same song and seed, 38 s, read as
sheets of a frame every 3 s). The first second of a fresh film is the picture wanted: bold bands
and curls. By 3 s the whole frame is one whirl and by 6 s one colour, which then thins through the
orders all together. Sixteen takes with one thing changed in each named the cause:

- Rock and slosh off: the same wash. The film's grid at 256 for 128: the same wash, a little
  finer in the first seconds. So neither the tilt of the tray nor the grid.
- The plate's push on the film's air (`SOAP_AIR_K_STIR`, 6) at a quarter and at a twelfth: the
  bands and curls last all 38 s. The music's hands keep the plate's liquid moving the whole song,
  the air over the film takes that flow at six times its speed, and a 128 grid averages a film
  wound that many times to one thickness.
- The colour table's grade (`soapFilmLut`: notch floor 0.0725, chroma kept 0.67), drawn without:
  much stronger colour. The grade was fitted for the film as a sheen over a lit plate; behind
  Film Lamp the film is the picture and the grade greys it by a third.
- A film thin enough to reach black film (laid 0 to 300 nm, noise 0.9): it goes black all at
  once near 15 to 18 s through a speckle of single black cells, and the film drawn after it is
  black at once too, so the dim plate shows for 20 s. Black film is not the way to contrast on
  this grid.

What changed:

- **Film Stir** (`soapFilmStir`, 0 to 2, default 1, `soapStir` in `src/lib/soapLamp.ts`): the
  plate's push on the film's air, in times the push it was built with. 0 is a film that only its
  own plumes move.
- **Film Colour** (`soapFilmColour`, 0 to 1, default 0): from the graded table to the film's own
  colour. The plate carries both tables (`soapFilmLutPair`) and mixes them, so 0 is the shader's
  picture as it was, to the byte.
- Soap Film wears Film Stir 0.2, Film Colour 1 and Thinner Film 300 (was 200). Black Card copies
  it and changes with it.
- Both dials are on the panel, the phone, MIDI, the sequencer and the desks' pins.

What it measured: FILMS

`npm run soapplate` holds both dials (six new lines: Film Colour 0 is the same picture to the
byte, 1 has 1.25 times the chroma or more and a darkest tenth 0.8 times as bright or less; Film
Stir 0 leaves a stirred film within 0.01 nm of a still one, a quarter moves it between an eighth
and a half as far as the whole push, 2 moves it 1.2 times as far or more).

## Found
- **59-50d** (M, open): the film is soft at the app's size. A 128 grid read through a B-spline
  is about 20 px a cell at 2560 across; at 256 the first seconds are finer and nothing else
  changes. A finer film, or a sharper read of it, is the film's own work.
- **59-50e** (M, open): black film arrives as a speckle of single cells, not as islands with an
  edge, and a film laid thin enough to start near black is black again the moment it is drawn
  after a redip (seen with a fresh film of 0 to 300 nm at noise 0.9, redip at 100 nm).
- **59-50f** (S, open): at 16:9 the frame fills the longer side, so only the middle 72 of the
  film's 128 rows are in view: the black cap at the top and the thick foot are never seen.
- **59-50g** (S, open): `scripts/lab.mjs` steps the solver alone, so the tray's rock, the slosh
  and the music's hands never reach the film there, and `lab.vel` kicks move it by a few percent.
  What the music does to a look's film can only be filmed in the app.

## Notes
- **59-50b**: the wash was the music's push on the film's air, and the grey the table's grade.
  Black over large areas is still open (59-50e), and so is finer detail (59-50d).
- **59-50c**: partly answered: `soapplate` now holds Film Colour's chroma. A line for Film Lamp 40
  with Thinner Film is still owed.
