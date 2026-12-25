# DawnPlate.swift split before it passes the size limit

Ships: 13-native-6b-22c

`mac/Sources/ChromaGlassNative/DawnPlate.swift` stood at 96,831 bytes on `main`, and four open
pull requests add 12,912 more between them (#2093 4,964, #2043 4,563, #2111 3,175, #2117 210): 109,743
with all four in, against the 102,400 `npm run sizes` allows one file. Whichever merged third would
have turned `main` red.

A pure move, no line rewritten. 208 lines went to a new file beside it, `DawnPlatePlumbing.swift`
(13,308 bytes), as an extension of the same class: the takes (`folder`, `startTake`, `endTake`), the
pipe to the helper (`send`, `sendLine`, `write`, `heard`), the stepped film's watch (`filmEnd`,
`filmWatch`, `filmStalled`, `stopAsking`), the kept samples and the frame clock's reading (`keep`,
`counts`, `frameClock`), the window's view (`DawnPlateView`) and the two sections of the file's head
that describe takes and the stepped film. `DawnPlate.swift` is now 85,348 bytes. Swift's `private`
ends at the file, so the 34 members that stay and the 14 that moved which the other file calls are
now the module's; nothing else changed, and a script compared the two files with the old one line
for line (1,334 staying lines identical, 34 differing only by the dropped `private`, 0 other).

Each of the four open branches was merged onto this cut in a scratch tree: all four merge without a
conflict, to 90,312 (#2093), 89,911 (#2043), 88,523 (#2111) and 85,558 (#2117) bytes, about 98,260
with all four in.

`npm run enginewire` 138 of 138 and `npm run macshell -- --core` 333 of 333, before and after. The
Swift itself compiles only on a Mac: the pull request's `Native Mac app` job is that check.

## Found
- **13-native-6b-22c** (S, done here): `DawnPlate.swift` is at the repository's limit for one file;
  split it as a pure move. The same item #2093's entry names.
- **13-native-6b-22d** (S, open): the split could only take what no check pins. `npm run enginewire`
  and `npm run macshell -- --core` read `DawnPlate.swift` as text and look for `makeSurfaces`,
  `attachUnder`, `rescaled`, `fitToPlace`, `stageOwed`, `staged`, `tick`, `feedWall`, `retire`,
  `filmShown`, `fromPage` and the `private` on several of them in that one file, so the plate's life
  (about 60 KB with its stored state and their comments) cannot move until those checks read the
  plate's sources as a set (every `DawnPlate*.swift` joined), which is a change to the checks' input
  and wants its own pull request and a skeptic's read. With all four open branches in, the file is
  about 4.1 KB under the limit again: this is the next cut, and `fromPage` (103 lines) and `report`
  (89 lines) are its largest pieces.

## Notes
- **13-native-6b-22**: `scripts/dawnplateclocktest.mjs` names where `frameClock` and its `onGrid`
  bar live; three comments there now say `DawnPlatePlumbing.swift`. No bar or input changed.
