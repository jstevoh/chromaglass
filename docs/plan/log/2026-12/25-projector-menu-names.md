# The Projector menu says what is wrong first (13-native-1j, 13-native-1k)

Ships: 13-native-1j, 13-native-1k

**13-native-1j.** With the desks on the projector and the show on the laptop, the Projector menu
opened on the laptop's own panel and its mode: true, since that is where the show was, and read in
a hurry as "the projector is fine". It now opens on what is wrong, "The controls are on the
projector", with "Swap the Desks and the Show" under it, then the projector's name and mode, and
the way to show on the laptop is called "Put the Show on This Mac's Screen". A Mac whose only
screen is an outside one says "The controls are on the only screen" instead of "No projector
found". Show mode's own wall line says the same words. With a second outside screen free the show
is on that one, nothing is wrong, and both still open on its name.

**13-native-1k.** macOS lists no screen for a mirrored projector, so the app cannot keep a film or
a check off it, and this does not change that. What changed is that nothing said so. A launch that
may not use the projector, while macOS copies the laptop's panel onto one, now writes in its log
that it is on the projector too and that Stop Mirroring ends it. The menu's notice for a show says
that the room sees everything on this Mac's screen, the controls too.

Measured with `npm run macshell -- --core`: the new lines on the old code, 441 ok and 5 FAIL,
exactly those five; on this one, 446 of 446. Two more cases came from the review of the checks, and
on the first version of this change both were red (444 of 446): two outside screens copying each
other with the panel free (nothing to warn of), and a free second outside screen (nothing wrong).

No phone version: these are the screens cabled to the Mac, in the Mac's menu bar. A phone has none.

## Found

- **13-native-1y** (S, Mac): with the laptop's panel free and two outside screens copying each
  other, the Projector menu says "The projector is showing a copy of this screen". It is a copy of
  the other outside screen, and the room does not see the desks. Older than this change.

## Notes

- **13-native-1j**: shipped. The real menu with a projector that came up as the main screen is
  still owed: `docs/plan/needs/13-native-1j-menu-names-mbp.md`.
- **13-native-1k**: shipped as a warning. The app still cannot keep off a mirrored projector; a
  trial, a film or a check run while macOS mirrors is seen by the room until Stop Mirroring.
