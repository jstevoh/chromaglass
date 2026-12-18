# 19ak-65: the phone link, the assistant's room keys and the desk's rides fold, red on main's browser parts

Ships: none

Main's deploys at fc62e5b and 6bc42b9 had all four browser parts red. Each was dated with
`npm run culprit -- --check '<name>' --back 30` and fixed at its cause; no bar moved.

- **browser2, "The phone link"** (#1699, 13-train-5). `src/lib/showPath.ts` imported
  `./basePath` with no extension, so every check that loads it under Node's
  `--experimental-strip-types` (`scripts/phonelink.mjs` first) stopped at ERR_MODULE_NOT_FOUND
  before measuring anything. The import names `./basePath.ts` now, as every other one in `src/lib`
  that a check reaches does; `node --experimental-strip-types scripts/phonelink.mjs` passes every
  line again.
- **browser4, "The owner's assistant link"** (#1665, 54i-2). `inputDelay` joined the rig's keys
  in `src/lib/lookFade.ts` without the relay's list being written again: room keys 88 against 89,
  red on every deploy since efc7804. `node scripts/assistant.mjs --write` added it;
  `node scripts/assistant.mjs` 387 ok, 0 FAIL.
- **browser, "What the desk has that nobody can see, owed" (35c-6a)** (#1697, 55-39). The row of
  the deck's names came in as a 36 px row inside the deck, and the deck spans every column, so it
  took 36 px from the right column: at 1280×800 the rides' scroller ended at y 413 and Macro Zoom
  and Automate rate (rows at 399–448) went under the fold, 6 of 8 rides in view. Beside a column
  the names are now a grid row of their own over the left column and the plate, and the right
  column runs down beside it to the deck (`namesApart` in `src/components/desk/Desk.tsx`). Row 2
  keeps its 420 px (36 + 268 is the 304 px deck it was), the right column ends at 504 again:
  `npm run deskreach` rides1280 8 of 8 in view, the Bottles whole (was 6 of 8). All nine names fit
  the row's 968 px at 1280×800. Stacked (under 768 px) the row stays inside the deck.
- **The deck's names, Film** (55-39, found by the owed-checks thread's new deskreach line). A
  click on Film's name left it 20 px past the deck's right edge: the ‹ button that comes in once
  the deck scrolls takes 28 px of the scroller, so the furthest scroll grows by 28 under the
  scroll, and `scrollDeckPanel` had clamped to the furthest scroll read before it. It now measures
  again once the smooth scroll ends (`scrollend`, or a 900 ms timer) and finishes the move:
  Film 978–1244 inside the deck's 28–1252 at 1280×800 (was 978–1244 against 28–1224).
- **browser3, the phone's Looks sheet and clean screen** (#1687): the app is right (Ben-Day and
  Projector Focus sit behind the look controls' toggle, 55-3; the clean screen leaves on a
  two-finger tap, 55-24); the check moved with it in the owed-checks thread's PR.

## Found
- **19ak-65b** (S, open): "A frame submits what it needs and no more" (46n, browser4) red on
  6bc42b9 only ("Poster flushed 24 times", at most 14 a frame). Culprit names #1700, which touches
  nothing it reads, and the line was red on 2 of the 5 deploys before its last green: it flips.
  Read Poster's flush count over ten runs before touching the bar or the code.

## Notes
- **55-39**: the names row stands over the deck beside the columns, under it nowhere; the old
  1440×900 Macro line (35c-6b) asks for the old deck order, and the owed-checks thread's PR
  rewrites it for Tools, Dyes and Patches first. That line's bar change waits on the owner.
