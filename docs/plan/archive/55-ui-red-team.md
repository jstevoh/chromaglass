# Archive: 55. The UI red-teamed by a performer and a researcher (asked 2026-12-05)

The closed items of [`docs/plan/55-ui-red-team.md`](../55-ui-red-team.md), moved here whole by `node scripts/planarchive.mjs`
and kept for reference. Ids are unchanged: `grep -rn '<id>' docs/plan/` finds an item here or
in the live file. Stories moved before 2026-11-21 are in `docs/plan-shipped.md`, under the same numbers.

## Show safety and what the performer sees (ranked)

- ~~**55-1**~~ *Command-R reloads the show in the Electron app.* **Not doing (the owner,
  2026-12-05: not worth a fix).** Electron's stock View menu (`desktop/main.js:781`) brings
  Reload (⌘R) and zoom, and R alone records on the desk; the owner judged the risk too small
  for the work, and Electron leaves at the launch show. Not to be re-proposed.
- ~~**55-2**~~ **Shipped (PR #1543)** *(S, Antigravity; 32)* *An on-air light in the desk's header, and "Live" means
  one thing.* The header's dots show Rec but never the broadcast (`DeskHeader.tsx:196-256`); the
  broadcast's state is only inside the Live Show panel, which may be docked off screen (55-5).
  Meanwhile the plate bar's Live | Preview switch (`Desk.tsx:539`) uses "Live" for the plate's
  target, so "am I live?" has two answers on one screen. **Fix:** an "On air m:ss" pill in the
  header in the live tone while any destination is sending, red when one is retrying or refused,
  pressing it opens the Live Show panel; rename the plate switch Wall | Preview on the desk,
  the phone and in the guide. Pass mark: `npm run liveshow`, `npm run layout`, `npm run phone`
  and `npm run guidenames` green. (`OnAirPill.tsx`, `DeskHeader.tsx`, `Desk.tsx`, `GuidePanel.tsx`,
  `docs/guide.md`.)
