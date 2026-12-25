# The show window's end of the Metal projector has its own file

Ships: 13-native-1h-11

`ShowWindow.swift` had grown past the 40 KB warning line. Its Metal projector door (the page's
`metal-projector` messages, the wall opened and closed, the rays on it, the hand-back when the Metal
plate ends) is now `ShowWindowMetal.swift`, an extension of the same class. A pure move: 43,390 bytes
and 739 lines before; 36,468 and 603 after, with 7,485 bytes and 149 lines in the new file.

| Old lines in `ShowWindow.swift` | New home |
| --- | --- |
| 566 to 700 (`// MARK: The projector drawn by Metal` to the end of `plateLeftWall`) | `ShowWindowMetal.swift` 13 to 147 |
| everything else | stays |

What changed besides where it lives: seven stored properties and three functions lost `private`,
because the two files now call each other; and `scripts/macshell-pageask.mjs` reads the new file for
the order it holds (the wall is given its page before the first frame can come).

## Notes

- **13-native-1h-12** not moved on: CI has nowhere to run the in-app wall line yet. It needs the full
  `npm run macshell` on a Mac runner that has a dawn.node; no workflow runs the full check, and
  `desktop.yml` builds dawn.node only on the hand-run signed build (the hosted runner lacks cmake and
  go). It still waits on 13-native-6b-14h, and `docs/plan/needs/13-native-1h-12-mac.md` stands.
