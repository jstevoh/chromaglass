# 54n-2c: the hand-over carried on a real Mac
Need: mac
Mac: any
Item: 54n-2c
Run: npm run macshell -- --core
Waits: Gate A rows 9, 29 and 30's proof in the real apps (the carry, the kit import in WKWebView, the held update)
Added: 2026-12-19

`npm run handover` proves the feed, the gate, the kit's writing and reading in node and a
browser, and `npm run macshell -- --core` proved the Swift carry in a cloud session with a
toolchain unpacked beside it (158 of 158). Four readings are the Mac's.

1. The carry from a real Electron folder. On a Mac with the Electron app used (a show, a
   licence, a TV paired), quit it, then open a debug native build pointed at it:
   `CHROMAGLASS_HANDOVER_FROM="$HOME/Library/Application Support/ChromaGlass"` with a fresh
   `CHROMAGLASS_USER_DATA`. Read the note `handover.json` in the new folder and the show,
   licence and TVs in the app.
2. The kit in the native page. With an Electron build of this change on a hand-over feed
   (`node scripts/handoverfeed.mjs` on a local server), let it find the release so
   `handover-kit.json` is written, then step 1: the native page should log "[handover] the
   Electron app's show came across" and start again with the setlist, pads and looks the
   Electron page had.
3. The held update. On a Mac below 26 (the Air if it is still on 15), the Electron build on
   that feed: Check for updates says it stays, with both versions named.
4. A restore by hand in the native app (added 2026-12-25): Set › Restore from backup… with a file
   another Mac saved. The file opens, the question names what it holds, and after the restart the set,
   the saved looks and the MIDI map are the file's. The backup Mac's dress run does this anyway.

2026-12-21, the Air at `5a4c720df`: `npm run macshell -- --core` 218 of 218, exit 0 (the native app never writes a hand-over kit and says so; updates state/act/auto reach the app). The three hand steps (the carry, the kit in WKWebView on a hand-over feed, the held update below macOS 26) were not taken: they need an Electron build on `scripts/handoverfeed.mjs` and a person.

2026-12-22 run (the night of 12-21), the Air at `801eea047`, under maclock: `npm run macshell -- --core` 219 of 219, exit 0. The three hand steps were not taken.

Reading 2026-12-23 on the MacBook Pro at `fda70ed91` (plan log `docs/plan/log/2026-12/23-mbp-readings.md`), lock screen up for part 1, so a smoke test for anything paced by the screen: macshell `--core` 219 of 219, exit 0. The real-app proof of rows 9, 29 and 30 is still owed.
