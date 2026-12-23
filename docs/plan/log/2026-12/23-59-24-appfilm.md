# 59-24: looks filmed to a song in the native app

Ships: 59-24

The owner, 2026-12-23: rating films must be made on the MacBook Pro in the app, not in a browser on
the Air, whose picture is much lower in quality. Round four's first 21 takes were made the old way
(the Record button in Chromium at 1440 x 900, 25 to 58 frames a second) and are thrown away.

`npm run nativefilm` has no sound, so a look never hears the song it is judged with, and `npm run
sitefilms` opens Chromium. `npm run appfilm` opens the native app through the door `npm run
macshell` uses and has it make its own Song film of each look: 2560 x 1440 at 60 frames a second,
every frame drawn, the song heard by the show and kept in the file. Each film is held to its exact
frame count, its size, its sound, and a picture that is neither black nor flat.

## Found
- **59-24** (S, shipped here): `scripts/appfilm.mjs`, and docs/filming.md says when to use it.
