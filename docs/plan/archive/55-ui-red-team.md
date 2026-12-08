# Archive: 55. The UI red-teamed by a performer and a researcher (asked 2026-12-05)

The closed items of [`docs/plan/55-ui-red-team.md`](../55-ui-red-team.md), moved here whole by `node scripts/planarchive.mjs`
and kept for reference. Ids are unchanged: `grep -rn '<id>' docs/plan/` finds an item here or
in the live file. Stories moved before 2026-11-21 are in `docs/plan-shipped.md`, under the same numbers.

## Show safety and what the performer sees (ranked)

- ~~**55-1**~~ *Command-R reloads the show in the Electron app.* **Not doing (the owner,
  2026-12-05: not worth a fix).** Electron's stock View menu (`desktop/main.js:781`) brings
  Reload (⌘R) and zoom, and R alone records on the desk; the owner judged the risk too small
  for the work, and Electron leaves at the launch show. Not to be re-proposed.
- ~~**55-2** *(S, Antigravity; 32)* *An on-air light in the desk's header, and "Live" means
  one thing.*~~ **shipped (2026-12-07, this PR):** added `"On air m:ss"` pill (`data-testid="on-air-pill"`) to `DeskHeader.tsx` reading `useLiveShow()` / `onAir()` (live tone while sending, solid red while any destination is retrying or refused, clicking opens/scrolls the Live Show panel, reflected in `dot-fold` when folded at 1024 px), and renamed the plate bar's `Live | Preview` switch to `Wall | Preview` in `Desk.tsx`, `GuidePanel.tsx` and `docs/guide.md` (`src/components/phone/` has no plate switch). Check owed: `npm run liveshow` should verify the header's `"On air m:ss"` pill (live tone while sending, red while retrying/refused, clicking opens the Live Show panel) and `npm run layout` should verify `Wall | Preview` on the plate bar. (Originally: header dots showed Rec but never the broadcast (`DeskHeader.tsx:196-256`), broadcast state was only inside Live Show, and `Desk.tsx:539` used "Live" for the plate's target.)
