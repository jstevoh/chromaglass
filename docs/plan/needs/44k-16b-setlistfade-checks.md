# 44k-16b: check line and pin move owed for set_list_edit fade and capture
Need: check
Item: 44k-16b
Waits: check lines, mutants, and moving the `SET_OPS` completeness pin in `scripts/assistant-edit.mjs` for `set_list_edit` `fade` and `capture`
Added: 2026-12-19

`44k-16b` adds `fade` and `capture` to `set_list_edit` (`mcp/editTools.js`, `server/assistantEdit.js`, `src/app/editNow.ts`, `src/app/useSetActions.ts`).

1. Check move owed (`scripts/assistant-edit.mjs:322`): `editPageLines` asserts that every op in `guard.SET_OPS` ran (`never done: set:fade | never done: set:capture`), and passes `setEditDoor` without `capture`. Update `editPageLines` to pass a `capture` callback in `setEditDoor`, exercise `S('fade', ...)` (setting `0`/`4`, clearing with `null`, refusing `3`, and undoing) and `S('capture', ...)` (capturing controls/rides and undoing), and add `fade` and `capture` mutants to `PAGE_MUTANTS` and `EDIT_MUTANTS`.
2. Check line owed (`scripts/assistant-edit.mjs` `editFullLines` + `standInEdit`): verify `set_list_edit` with `command: 'fade'` (sets `fade` in `show_state`, refuses off-choice seconds like `3` with nothing sent) and `command: 'capture'` (sends `op: 'capture'`, records captured rides/controls, and undoes via `restore`).
