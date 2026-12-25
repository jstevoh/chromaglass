# 59-50: Soap Film's colour, by a lamp of its own on a thinner film

Ships: none

The owner judged Soap Film beside a real show in round five: "A has a lot more contrast and
interesting shapes. B is a bit washed out and muddy". Measured as the row asked, before any
change (reelreader, the take he judged and the show's clip): ours stood between 0.28 and 0.56 of
white, 1.1 stops, 0% black, two hues (red 52%, rose 35%), hue spread 0.09; the show 6.9 stops,
65% black, hue spread 0.61.

Why it was pale. Since 32d-6 the film's reflection is the real one, at most 7.7% of the light on
it, so the picture was the warm dye of the two glasses behind the frame, softened by the blur,
the gooey edge and the smear, with the film a sheen on top. And the film was laid at 350 to
750 nm, the third order and up, where every thickness is a pale pink or a pale green.

What changed, after 54 takes in the Mac app on the MacBook Pro:

- **Film Lamp** (`soapFilmLamp`, 1 to 64, default 1, `src/lib/soapLamp.ts`): a lamp on the film
  alone, and the iris closed for it so the film's brightest band over a white plate stays at
  white. Soap Film wears 40: the film drawn 10 times brighter, the plate behind at 0.25.
- **Thinner Film** (`soapFilmThin`, 0 to 300 nm, default 0, `freshFilm` in
  `src/gpu/soapFilmPlate.ts`): the film drawn that much thinner, as a slower pull does. Soap Film
  wears 200: 150 to 550 nm, the first two orders.
- The look: Frame Tilt 12 to 30, blur 0.2 to 0, Gooey 0.3 to 0, Smear 0.35 to 0.1, and both
  glasses pour what the music's hands pour (the front was 2.5 times the dye in pools 1.6 times as
  wide; the back 6, now 3).
- Both settings are on the panel, the phone, MIDI, the sequencer and the desks' pins; at their
  defaults the plate's shader multiplies by 1 and the film is laid as it was. Black Card copies
  Soap Film and changes with it.

What it measured (reelreader, the same song and seed, 38 s, the take the owner rated against the
new one): hues from red 52% and rose 35% to orange 15%, blue 12%, violet 12%, yellow 11%; hue
spread 0.09 to 0.14. Range of light 1.1 to 0.8 stops and black 0% to 0%: not better. Black Card:
hues from red 88% to orange, blue, azure and yellow at 12 to 13% each, 8.5 to 8.7 stops, black
53% to 52%.

The owner saw both pairs side by side on 2026-12-24 and chose to ship the colour, with contrast
and shapes left open (59-50 stays open for them, as 59-50b below). `npm run lint`, `sizes`,
`panel`, `panelkinds`, `desk` (65 of 65), `readmes`, `assistantsettings`, `plate`, `filmtable`, `backplate`
and `planlog` pass.

## Found
- **59-50b** (L, open): Soap Film has no black and no fine shapes. What was tried and did not
  work, so it is not tried again: the film's light times 8 with the plate as it was (bright
  pastel from edge to edge); a black ground behind the film (plate at 0.04: the same range of
  light, because a film thicker than about 150 nm is bright in every band); a fresh film of 40
  to 450 nm at noise 0.85; and drawing film under 110 to 120 nm as black film, the jump a real
  film makes (specks only: the film in view hardly ever thins that far in a 38 s take). Black
  needs the film itself to reach black film over large areas and to hold it, which is its
  thinning and its pull, not the look's settings. Its shapes are the size of its 12 mm sheets on
  a 128 grid.
- **59-50c** (S, open): the two settings have no check of their own picture. A lab check that
  Film Lamp 40 with Thinner Film 200 reads four hues or more where the defaults read two would
  hold the look's colour.

## Notes
- **59-50**: the film's colour is fixed and live looks wear it; the row's contrast and shapes
  are 59-50b.
- **59-51**: Black Card's liquid is now the rainbow film, which is nearer what the owner asked
  for there (Cut Gels' colours with Black Card's liquid) and does not answer it.
