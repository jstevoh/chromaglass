# 55-44: a panel keeps its home spot across tabs

Ships: none

In a tab of the owner's own, Bottles sat in the deck while Perform keeps it top right above Rides, and nothing tied a panel to one place across tabs. This PR ships the Perform home-spot helpers and edit-mode / drag-to-snap ghosts while keeping `addTab` on `emptyLayout()` until `scripts/desklayout.mjs:119-121` is moved (filed in `docs/plan/needs/55-44-new-tab-desklayout-check.md`).

- Added pure home-spot helpers in `src/lib/deskTabs.ts` (`HomeSpot`, `performHome`, `homeInsertIndex`, `isOffPerformHome`, `snapToPerformHome`, `homeGhostsForLayout`).
- Added `src/components/desk/HomeGhost.tsx` so edit mode (with the tab pencil open) shows a dashed Perform home ghost for every open panel that sits away from its Perform slot or relative order, and dragging any Perform panel shows its home ghost to snap to (within 16 px).
- Clicking a ghost in edit mode snaps the panel straight home without closing edit mode (`TabStrip.tsx`); dropping onto or near a ghost while dragging snaps it directly to Perform's slot and order (`Desk.tsx`).
- `addTab` remains on `emptyLayout()` in this PR so `npm run desklayout` stays `72/72 checks passed` without editing a check.

Measured after merging `origin/main` (`ef82e313d`) and reverting `addTab` to `emptyLayout()`:
- `npm run desklayout` → `72/72 checks passed` (baseline `4506f1065` was `72/72 checks passed`; before reverting `addTab` it was `71/72 checks passed` on `FAIL  a new tab is empty, last, and named so it is not mistaken for another`)
- `npm run panelkinds` → `21/21 panel-kind checks passed`
- `npm run deskmemo` → `38/38 checks passed`
- `npm run cloudsync` → `23/23 cloud sync checks passed; 38 KV writes in all`
- `npm run planlog` → `planlog: all ok` (`ok  every log entry and need in this tree reads (211 entries, 73 needs)`)
- `npm run readmes` → `ok   4 code files changed since ef82e31 under src/ and server/: 0 exports its README does not match`
- `npm run lint` → `linthypot: ok (no file has more Math.hypot calls than it had on 2026-12-18)`
- `npm run sizes` → `ok   2407 text files: every other one at or under 100.0 KB, 8 over it held at their ceilings (1031.5 KB in all), 6 ledgers; baseline read against ef82e313d`
- `npm run build` → `✓ built in 8.56s`

## Notes
- **55-44**: `check move owed:` `scripts/desklayout.mjs:119-121` pins `openPanels(added.tabs[3].layout).length === 0` (`a new tab is empty, last, and named so it is not mistaken for another`); tracked in `docs/plan/needs/55-44-new-tab-desklayout-check.md`. Once moved, flip `addTab` in `src/lib/deskTabs.ts` to clone the live `perform` tab (falling back to `baseLayout('perform')`).
- **55-44**: `check owed:` add a desk check covering Perform home ghosts in edit mode (click-to-snap) and drag-to-snap to a panel's Perform home spot; also tracked in `docs/plan/needs/55-44-new-tab-desklayout-check.md`.
