# 55-44: move desklayout new-tab assertion and add Perform home-ghost check
Need: check
Item: 55-44
Waits: `addTab` in `src/lib/deskTabs.ts` starting uncopied new tabs from Perform's layout instead of `emptyLayout()` waits on moving `scripts/desklayout.mjs:119-121`; automated coverage for Perform home ghosts in edit mode (click-to-snap) and drag-to-snap is also owed
Added: 2026-12-22

Check move owed:
- `scripts/desklayout.mjs:119-121` asserts `openPanels(added.tabs[3].layout).length === 0` (`a new tab is empty, last, and named so it is not mistaken for another`).
- PR #1883 ships the edit-mode Perform home ghosts and drag-to-snap helpers while keeping `addTab` on `emptyLayout()` so `npm run desklayout` stays 72/72 green without editing a check.
- Once `scripts/desklayout.mjs:119-121` is moved to expect Perform's layout (live `perform` tab when present, otherwise `baseLayout('perform')`), flip `addTab` in `src/lib/deskTabs.ts` to clone Perform instead of `emptyLayout()`.

Check owed:
- Add a desk check covering Perform home ghosts in edit mode (click-to-snap without closing edit mode) and drag-to-snap (dropping on or within 16 px snaps to Perform's slot and order).
