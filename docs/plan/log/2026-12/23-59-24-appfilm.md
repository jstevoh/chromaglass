# 59-24: looks filmed to a song in the native app, and a Mac film's sound that plays

Ships: 59-24, 59-24a

The owner, 2026-12-23: rating films must be made on the MacBook Pro in the app, not in a browser on
the Air, whose picture is much lower in quality. Round four's first 21 takes were made the old way
(the Record button in Chromium at 1440 x 900, 25 to 58 frames a second) and are thrown away.

`npm run nativefilm` has no sound, so a look never hears the song it is judged with, and `npm run
sitefilms` opens Chromium. `npm run appfilm` opens the native app through the door `npm run
macshell` uses and has it make its own Song film of each look: 2560 x 1440 at 60 frames a second,
every frame drawn, the song heard by the show and kept in the file. Each film is held to its exact
frame count, its size, its sound, and a picture that is neither black nor flat. First film on the
MacBook Pro, Lava Lamp to a 38 s song: 2280 frames of 2280, solver at 512², 38 s to make.

That first film also showed a fault anyone using the Mac app would meet. Its sound could not be
opened: the Mac's web engine describes its AAC with a whole ES descriptor where Chrome gives the two
bytes inside, and the film's header wrapped it a second time, so a player read object type 0 and no
channels. `audioSpecificConfig` now takes the two bytes out, in the film's header and in the live
stream's, which sent the same bytes. `npm run render`: the film made from either form is the same
file, byte for byte (before, they differed).

## Found
- **59-24** (S, shipped here): `scripts/appfilm.mjs`, and docs/filming.md says when to use it.
- **59-24a** (S, shipped here): Song films and streams from the Mac app carry a sound header players can read.

## Notes
- **59-20**: the owner, 2026-12-23: no lasers; only physical objects and camera effects, as analogue
  as possible. The laser part is dropped, and shapes and tunnels are built as physical things.
- **59-21**: the same rule: the fractal comes only from video feedback, not from a drawn dive.
