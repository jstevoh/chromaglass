# 19ak-100: the checks map is two files

Ships: 19ak-100, 57-30o

`docs/checks-map.md` was 102,362 bytes against the 102,400 a file may have, so the next row
anybody added turned `npm run sizes` red. A pure move: the 32 rows for the two Mac apps, the
Metal helper that draws their plate and the engine off the page's thread went, byte for byte,
to `docs/checks-map-mac.md`. The rows of the two files together, sorted, are the rows the one
file had. The Mac's went because they are read together and by nobody else, and because they
are the longest.

| | before | after |
| --- | --- | --- |
| `docs/checks-map.md` | 102,362 | 75,155 |
| `docs/checks-map-mac.md` | none | 27,990 |

Old lines 89, 115, 140 to 147, 156 to 164 and 166 to 178 are the new file's rows, in that
order. Everything that points a reader at the map (`CLAUDE.md`, `docs/handoff.md`,
`docs/README.md` and the map's own first lines) now says `docs/checks-map*.md`, so one grep
reads both. No script reads either file. The row 13-native-4d-5 wants corrected is in the new one.
