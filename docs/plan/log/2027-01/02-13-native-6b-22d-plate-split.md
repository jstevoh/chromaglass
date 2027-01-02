# 13-native-6b-22d: the plate's options and its surfaces move out of the Mac app's largest file

Ships: 13-native-6b-22d

`mac/Sources/ChromaGlassNative/DawnPlate.swift` stood at 101,969 bytes, 431 under the 102,400 that
`npm run sizes` allows one file, so the next line added to the plate that plays the January show had
to move something out first. It is now 83,031 bytes, with 19,369 free. A pure move: no line was
rewritten and no check was edited.

| Lines in the old `DawnPlate.swift` | What | Now in |
|---|---|---|
| 99-177 | `Options` | `DawnPlateOptions.swift` (new, 8,686 bytes) |
| 179-230 | `options(packed:)` | `DawnPlateOptions.swift` |
| 565-616 | `makeSurfaces` | `DawnPlateSurfaces.swift` (new, 12,683 bytes) |
| 618-619 | `pool` | `DawnPlateSurfaces.swift` |
| 624-629 | `fits` | `DawnPlateSurfaces.swift` |
| 631-650 | `attachUnder(window:web:)`, `attachUnder(over:)` | `DawnPlateSurfaces.swift` |
| 652-679 | `rescaled` | `DawnPlateSurfaces.swift` |
| 681-719 | `fitToPlace` | `DawnPlateSurfaces.swift` |
| 721-734 | `stageOwed` | `DawnPlateSurfaces.swift` |
| everything else | the class, its stored state, the page's lines, the frames, the report | where it was |

Why these. The options keep none of the plate's state, so they left with no word of access changed.
The surfaces run at an open or a resize and never for a frame, so the asks, the frames' answers and
the wall's tick stay together where they were.

The one thing that changed is the word `private`, which Swift ends at the file. Two functions
(`makeSurfaces`, `fits`) and ten stored properties (`layer`, `carried`, `fedCarried`, `wallRate`,
`asked`, `resizing`, `turn`, `ports`, `stageLine`, `stageTold`) lost it, because one file now declares
what the other uses. `stage` is still `private(set)`, and `pool`, `rescaled` and `stageOwed` are as
private as they were. The class is `final` and the app is one module, so no call changes how it is
made.

What it measured:

- The moved lines put back where they stood, with those twelve `private`s, give main's file again:
  101,969 bytes, the same SHA-256.
- Before and after, with no check touched: `npm run macshell -- --core` 656 of 656, `npm run enginewire`
  166/166, `npm run macstep` 0 failed, `npm run surfaceports` all ok (the surfaces' flag is read once, now
  over 8 files), `npm run dawnplatesource` all ok (8 of the folder's 8 files).
- `npm run sizes` passes.

A cloud session cannot compile the app (AppKit and Metal). The pull request's own native Mac job does,
packs it and checks it.

## Found
- **13-native-6b-22h** (S, open): what the next cut of `DawnPlate.swift` meets. `report` (121 lines) reads
  `follow`, and `npm run enginewire` pins `private let follow = FilmFollow()` with its `private`, so the
  report cannot move to a file beside it until that pin is about the follow and not the word. The same
  holds for `reportWaiting`, `tick`, `stepAsk`, `fixPageClock`, `staged` and `named`, whose `private` is
  in a pin (`enginewire`, `macstep`, `macshell -- --core`). Change those pins first, in a pull request
  of their own, as 13-native-6b-22d-1 did. Not needed until the file nears the limit again.
