# Red checks for the drums in three places and for a drop of soap on the snare
Ships: none

Two pieces of the music's variety can now be built without a Mac: `npm run drumplaces` (57-24) and
`npm run soapdrop` (57-21) print what is missing today and fail nothing until it is built. No app code changes.

**The drums in different places.** On a look with no areas, the kick's hand and the snare's both work the
middle of the dish: of the 18 looks asked, two drums land within 0.01 of the radius of each other on 15, and
0.23 to 0.48 apart on the three with an air stone on the hats (57-25). The check plays each
drum's hand alone and asks for half the radius between any two, one place a drum hit after hit, in the
picture whichever way the screen is held, and the same from a saved look.

**A drop of soap on the snare.** Soapy Mess, Mushy Mushy, Louche and Foam Light have no such hand. The node
half asks for one drop of the Soap bottle a snare, soft or hard, and none in a loud passage, on another drum or in silence. The solver half runs today, with a drop
the size of Soap Film's: in 0.4 s it sends a ring of color 2.5, 2.2, 1.7 and 1.7 mm outward, where the same
drop of water sends it 0.2 and stops; a ring across the dish moves 0.00; and the hole it opens (26% of the
color) is down to 19% at 1.00 s. About 90 s on a cloud session, three plates side by side.

Each was turned green by a throwaway build, taken back after: the places as a new field on a cord, the soap
as one cord a look. They pass together, and each passes with the other still owed. A review then found
builds that would have passed and should not have: hands put on a plate the look has not got, hands turned down
to nothing, soap let go on the kick or the bass as well, and only hard snares answered (the check's drum never
played a soft one, and its loud passage was read on the wrong scale, so it was silence). Each now turns a line
red, and the purposeful looks and the amounts of today are held by tables of what every hand lays.

The first soap build was turned down, and rightly: a cord copied from Soap Film's kick dropped its soap at
0.89 of the radius, off a wide picture, and in a different place every snare.

## Found
- **57-21b** (S, new, gap): soap does not stir two colors of the same strength. What the solver moves under
  soap is how dense the color is (SOAP_EXCHANGE_METRES), so a red ring in an equally dense blue stays where
  it is (10.36 mm before and after 20 steps, against 12.27 on clear liquid), where in a dish the surface would
  carry the red out over the blue. A drop of soap shows most on a plate with clear places.

## Notes
- **57-24**: check written, `npm run drumplaces -- --owed=places`; the build takes out `places`. It needs a new
  field on a cord (with its clean-up, its control on the desk and the phone, and the shared file's formats),
  so it is code and not only data. The hats' air stones (57-25) may stay where they lie if the kick's place is
  turned a little away from them: (0.12, 0.34) leaves the nearest two drums 0.54 apart.
- **57-21**: check written, `npm run soapdrop -- --owed=soap` and its half with no GPU,
  `npm run soapdrop -- --node --owed=soap`; the build takes `soap` out of both lines. One cord a look, data only.
  Give the cord a smaller `size` and no `wander`, or `npm run drumplaces` turns red.
