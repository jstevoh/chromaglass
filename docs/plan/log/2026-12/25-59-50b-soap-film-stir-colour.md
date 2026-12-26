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

- Both dials are on the phone's Sound sheet too, with Film Lamp and Thinner Film, which the guide
  said were there and were on the remote only (`PhoneSoapFilm`).

What it measured. Films from this branch's build in the Mac app on the MacBook Pro, the same song
and seed, 2560 by 1440, 38 s, read as sheets of a frame every 3 s, the look as it now is against
the same build with the old values passed in (Film Stir 1, Film Colour 0, Thinner Film 200): the
old values are one pale colour from 6 s to the end; the new hold bands and curls in every frame,
and a fresh film is drawn near 30 s. The film from the branch is the trial take of the same
values to the byte of its sheet. Black Card the same: bands in each piece. Read by reelreader (960 by 540 copies, old values to new): Soap Film's
range of light 0.57 to 1.59 stops, its darkest tone (p5) 0.505 to 0.239, brightest (p95) 0.805
to 0.876, colourfulness 64 to 150, hue spread 0.060 to 0.555, black 0% to 0%; Black Card 8.70 to
9.69 stops, colourfulness 56 to 98, hue spread 0.019 to 0.611, forms 7 to 13, black 52% to 53%.
So the film is no longer washed out, and it still has no black.

Beside the show the owner judged it against (`reelreader beside`, 0.10.0, 20 s of each at 1280 by
720 and the show's frame rate; old values, new, the show): contrast between neighbouring areas
0.015, 0.057, 0.057; share of the frame strongly coloured 42%, 81%, 30%; hues 7.3, 10.2, 6.2;
tones 0.62 to 0.87, 0.46 to 0.92, 0.15 to 0.89 of full. Colour goes from short of the show to
ahead of it, with the dark end still behind. Fine detail in 12%, 35%, 58% of the frame, and edges
0.99, 1.68, 0.48 px wide: more detail than before and still short of the show's, and soft, which
is 59-50d. Film Stir 0.12 holds
finer curls but shows more of the black speckle at the thin edge and a comb at the redip, 0.3 is
nearer the whirl; 0.2 stays.

`npm run soapplate` holds both dials (eight new lines; the same numbers on the cloud's software GPU and
on the MacBook Pro's, where the whole check passes, 41 of 41): Film Colour left out is Film Colour 0 to the byte; at 1 the mean chroma goes 0.143 to
0.217 (bar 1.25 times), the mean lowest channel 0.139 to 0.087 (bar 0.85) and the picture follows
the reference's ungraded film at r = 0.954 (bar 0.9); Film Stir 0 leaves a stirred film 0 nm from
a still one (bar 0.01), a quarter moves it 1.12 nm against 4.46 nm at 1 (bar an eighth to a half,
and over 1 nm at 1), 2 moves it 8.77 nm (bar 1.2 times); and `besideStep` carries the dial both
ways the app asks it. A first draft of the dark line (the darkest tenth's luminance at 0.8) was
wrong before it ran: the grade lifts the lowest channel, not the luminance (0.122 to 0.108).

## Found
- **59-50d** (M, open): the film is soft at the app's size. A 128 grid read through a B-spline
  is about 20 px a cell at 2560 across; at 256 the first seconds are finer and nothing else
  changes. A finer film, or a sharper read of it, is the film's own work.
- **59-50e** (M, open): black film arrives as a speckle of single cells, not as islands with an
  edge, and a film laid thin enough to start near black is black again the moment it is drawn
  after a redip (seen with a fresh film of 0 to 300 nm at noise 0.9, redip at 100 nm).
- **59-50f** (S, open): at 16:9 the frame fills the longer side, so only the middle 72 of the
  film's 128 rows are in view: the black cap at the top and the thick foot are never seen.
- **59-50h** (S, open): on the cloud's software GPU `npm run soapplate` stalls at its redip step
  (section 5: a film written to 20 nm, then 90 steps), on main as on this branch, over 40 minutes
  where the 150 steps before it take 50 s. It passes on CI's runner in 5.4 minutes, so it is the
  cloud's machine; a cloud session cannot run the check whole.
- **59-50g** (S, open): `scripts/lab.mjs` steps the solver alone, so the tray's rock, the slosh
  and the music's hands never reach the film there, and `lab.vel` kicks move it by a few percent.
  What the music does to a look's film can only be filmed in the app.

## Notes
- **59-50b**: the wash was the music's push on the film's air, and the grey the table's grade.
  Black over large areas is still open (59-50e), and so is finer detail (59-50d).
- **59-50c**: partly answered: `soapplate` now holds Film Colour's chroma. A line for Film Lamp 40
  with Thinner Film is still owed.
