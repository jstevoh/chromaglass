# The checks three assistant and song items were shipped without

Ships: none

44f-3, 44c-3 and 43d-3 each merged with their check still owed. This answers all three needs files,
which are deleted here. No app code changes: each line was run against the fault it is for.

- **44f-3, the song's edges.** `npm run songs` walks the place back and forth across a section edge
  three ways and asks for each section's cue once. With the old rule back in `songShows.ts` the three
  lines fail (fired 1, 2, 1, 2, 1, 2). `npm run score` holds each of the seven readers that act at
  an edge to `positionNow()`, that clock itself, where two files take it from, and the lanes' tick.
  These are read in the source, since they are React hooks, each with the fault as its control.
  `songs` 59 lines, `score` 40.
- **44c-3, `get_settings`' `info`.** `scripts/assistant-info.mjs` asks the real MCP server for three
  settings and judges the ends, step, curve and help it answers with, and asks again with no keys.
  With the `info` line taken out of the server the check fails: "described nothing".
- **43d-3, a picture as the palette.** `scripts/assistant-palette.mjs`: a file needs Full; a picture
  and a film reach the display as the show server's address with their kind, never the path; six
  refusals with nothing sent; "From picture" only once one is loaded; a file that will not open
  changes no tool, Amount or layer; the kind picks film or picture. Seven server mutants and twelve
  of the page and the guard, each caught by its own line.

`npm run assistant` takes 2 minutes, and 8.5 with its mutants. Its entry said "about a minute".

## Notes
- Two runs of `npm run assistant` on one machine at once share ports and turn each other red (seen
  here: one run's guard named the other's music folder). Run it alone.
