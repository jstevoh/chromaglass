# 55-44: a panel keeps its home spot across tabs

Ships: 55-44

In a tab of the owner's own, Bottles sat in the deck while Perform keeps it top right above Rides, and nothing tied a panel to one place across tabs. `addTab` in `src/lib/deskTabs.ts` now starts a new tab from Perform's layout (the live `perform` tab when present, otherwise `baseLayout('perform')`) instead of `emptyLayout()`. Added pure home-spot helpers in `src/lib/deskTabs.ts` (`HomeSpot`, `performHome`, `homeInsertIndex`, `isOffPerformHome`, `snapToPerformHome`, `homeGhostsForLayout`) and a small `src/components/desk/HomeGhost.tsx` component so edit mode (with the tab pencil open) shows a dashed Perform home ghost for every open panel that sits away from its Perform slot or relative order, and dragging any Perform panel shows its home ghost to snap to (within 16 px). Clicking a ghost in edit mode snaps the panel straight home without closing edit mode (`TabStrip.tsx`); dropping onto or near a ghost while dragging snaps it directly to Perform's slot and order (`Desk.tsx`). Phone shares `addTab` via `useDeskTabs`/`TabStrip`, so new tabs created on the phone start from Perform's layout too; phone has no deck or drag-and-drop edit mode.

Measured before/after on `4506f1065` (branch `antigravity/feed-55-44-antigravity-panel-keeps`):
- `npm run desklayout` before: `72/72 checks passed`
- `npm run desklayout` after: `71/72 checks passed` (`FAIL  a new tab is empty, last, and named so it is not mistaken for another`)
- Pure node check (`scratch/verify-55-44.mjs`): `14/14 checks passed` (new tab copies Perform and tracks rearranged Perform; Bottles in deck with Rides first in right shows only Bottles ghost at `right[0]` and snaps to `right=[bottles,rides]`; swapped `[rides,bottles]` shows both ghosts and snapping fixes both; shipped Perform/Sequence/Setup have 0 ghosts; closed panels and non-Perform panels show 0 ghosts)
- `npm run panelkinds` → `21/21 panel-kind checks passed`
- `npm run deskmemo` → `30/30 checks passed`
- `npm run assistant` → `All passed.` (391 `PASS` lines)
- `npm run cloudsync` → `23/23 cloud sync checks passed; 38 KV writes in all`
- `npm run lint` → `exit 0`
- `npm run sizes` → `all passed` (`ok   2396 text files: every other one at or under 100.0 KB, 8 over it held at their ceilings (1031.5 KB in all), 6 ledgers; baseline read against 4506f1065`; warnings on `src/components/desk/Desk.tsx` 80.3 KB and `src/lib/README.md` 82.3 KB)
- `npm run build` → `✓ built in 7.03s`

## Notes
- **55-44**: `check move owed:` `scripts/desklayout.mjs:119-121` pins `openPanels(added.tabs[3].layout).length === 0` (`a new tab is empty, last, and named so it is not mistaken for another`); 55-44 makes `addTab` start from Perform's layout instead.
- **55-44**: `check owed:` add a desk check covering Perform home ghosts in edit mode (click-to-snap) and drag-to-snap to a panel's Perform home spot. Playwright UI check (`scratch/verify-55-44-ui.mjs`) waited 15 minutes on `maclock` for a deploy shard on this Mac and was stopped per the run rules.
