# 14h: offline play check for the cast and remote routes
Need: check
Item: 14h
Waits: check owed: offline cast and phone-remote reload (14h)
Added: 2026-12-17

`npm run offline` (50r-5) now proves the desk reloads with the network off, every script and
stylesheet of the build loads from the store, the self-hosted Geist face is drawn, and a
chunk failure offline leaves the worker and store intact (7/7 since the 14h re-carry). What
it does not do yet is reload `/?cast=true` and `/?remote=1` offline and confirm each renders:
line 1 shows their files are stored, not that the routes start. Add that as a line of
`npm run offline`.
