# Three of the morning's reds, and one that is already asked

Ships: 55-40-zoomchip

- **`npm run phone` stopped before its first line.** `src/lib/melodyWalk.ts` (#2104) imported
  `./lookOrigin` with no `.ts`. The site's build resolves that, and node running the TypeScript
  itself does not, so every check that loads the file by node died on ERR_MODULE_NOT_FOUND: phone,
  dawbridge, myvideo, widedials and shaderdials. It was the only such import those checks reach.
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

## Notes

- **42a-8**: `npm run ferrokick` ("the pool comes back where it was", 0.00109 against 0.0005) was
  reported again as maybe cloud only. It is not: the Mac read 0.00108 on 2026-12-23. Most of it is the
  thin-gap solve's step (42a-8b), and the bar is the owner's question in
  `docs/plan/needs/42a-8-ferrokick-step.md`. Nothing changed here.
