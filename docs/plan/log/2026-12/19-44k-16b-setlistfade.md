# 44k-16b: a set item's own fade and captured rides, from the assistant

Ships: 44k-16b

`set_list_edit` (`mcp/editTools.js`, `mcp/chromaglass-mcp.js`, `mcp/README.md`) now accepts `fade` (`seconds` in `0, 1, 2, 4, 8`, or `null` to fall back to the desk's fade) and `capture` (captures the Perform strip's pinned rides and their live values onto a set item). `server/assistantEdit.js` (`SET_OPS`, `SET_ITEM_FADES`, `editGuard`) validates both in Full mode and passes them to `src/app/editNow.ts` (`editSet`, `EditDoor.capture`), which calls the shared `captureSetItemRides` helper in `src/app/useSetActions.ts` — the same capture logic the Perform desk's item menu (`onItemAction(id, 'capture')`) runs, excluding `dimmer`. Both edits record onto Undo's `kept` stack so `undo` (`restore`) reverts them.

Scratch Node verification (`node scratch/verify-44k-16b.mjs`) against the real show server, real MCP server over stdio, and bundled `useSetActions.ts` + `editNow.ts` verified `set_list_edit` setting `fade: 4` on item 1 (and refusing `3` s with `0, 1, 2, 4, 8 seconds`, clearing with `seconds: null`, and restoring `4` on `undo`) and capturing `controls` (`speed: 0.72, viscosity: 0.44, dyeScale: 1.35`, excluding `dimmer`) + `rides` onto item 2, matching `onItemAction('item-1', 'capture')`.

## Notes
- **44k-16b**: `scripts/assistant-edit.mjs` (`editPageLines` line 322) pins `every` op in `guard.SET_OPS`, so adding `fade` and `capture` to `SET_OPS` leaves `never done: set:fade | never done: set:capture` failing in `npm run assistant` until Claude moves the pin and adds check/mutant lines for `fade` and `capture` (`docs/plan/needs/44k-16b-setlistfade-checks.md`).
