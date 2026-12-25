# Three of the morning's reds, and one that is already asked

Ships: 55-40-zoomchip

- **`npm run phone` stopped before its first line.** `src/lib/melodyWalk.ts` (#2104) imported
  `./lookOrigin` with no `.ts`. The site's build resolves that, and node running the TypeScript
  itself does not, so every check that loads the file by node died on ERR_MODULE_NOT_FOUND: phone,
  dawbridge, myvideo, widedials and shaderdials. It was the only such import those checks reach.
  `npm run phone` now reads 484 of 484; with `PW_WEBGPU=1` it starts but does not finish on a cloud machine (19ak-87).
- **The zoom chip hung off the plate at 1024 (55-40-zoomchip).** #1979 (58-1) put the Reg / Macro
  pair on it, which made it 471 px wide on a plate of 393: 264 to 735 px against 303 to 696. The
  report's "194 px down" is where the chip's top always is, not the fault. On a plate under 500 px
  it now leaves out the microscope, the cut time after Auto (still in Auto's tooltip and on its dial)
  and the wide letter spacing: 379 px, 310 to 689. It stays one row, because Blackout's chip hangs a
  fixed step under it. `npm run layout` 106 of 108 before, 108 of 108 after; the check is as it was.
- **A settings table nobody committed read green on its PR (19ak-86, done here).** The build writes
  `mcp/assistant-settings.json`, and in the logic part it ran before `npm run assistantsettings`, so the
  check read the build's file. With one dial's range moved and the table not committed, the check reads
  red before the build and green after it. It now runs before the build, and `npm run checks`
  fails if it is ever put after one.

## Found

- **19ak-87** (S, Claude, open) `PW_WEBGPU=1 npm run phone` does not reach its end on a cloud machine. Three full
  runs on 2026-12-25, with no line red in any of them: two stopped at the reload before the score panel
  (`scripts/phoneTabs.mjs`, 8 s for a page load) and one at a tap in Play, landscape (60 s). The plate drawn in
  software starves the page: a reload with two plates up took 17.9 s, then over 60 s, against 50 ms with
  no plate drawn. Longer waits would not settle it. The likely fix is to close or pause the first page's
  plate while the second is read, and to stop the plate before a reload.

## Notes

- **42a-8**: `npm run ferrokick` ("the pool comes back where it was", 0.00109 against 0.0005) was
  reported again as maybe cloud only. It is not: the Mac read 0.00108 on 2026-12-23. Most of it is the
  thin-gap solve's step (42a-8b), and the bar is the owner's question in
  `docs/plan/needs/42a-8-ferrokick-step.md`. Nothing changed here.
