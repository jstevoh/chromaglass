# 37x-12e-e: Undo of an imported set list puts Logo keep back

Ships: 37x-12e-e

The assistant's Undo of an imported set list now puts back the room switches that the file's `show` block named (today `logoRevealKeep`), and only while those switches remain as the import left them.

`EditDoor` gains optional `readRoom(): { base: unknown; show: SetListShow }`, returning the current `SetListShow` switches alongside the settings snapshot reference they were read from (typed with `satisfies Required<SetListShow>` in `useSetActions.ts`, so any future switch added to `SetListShow` has to be returned there too). `useSetActions.ts` keeps `room: (show) => updateSettings(show),` verbatim for `scripts/setlist.mjs`. In `src/app/editNow.ts`, `mRoom` mirrors pending room writes over the current settings snapshot until React renders a new snapshot, matching the existing mirrors (`mSet`, `mSaved`, `mSeqs`, `mSel`). On `import`, only the keys present in `read.show` are recorded in `Kept.room` (read before the write, and skipped if the door has no `readRoom`). On `restore`, the recorded room keys are checked with the rest of `Kept` before any write runs, and only the recorded switches are written back (and skipped if the import had not changed them), so a dimmer or switch the performer moved since stays theirs and a refused Undo touches nothing in the room.

`scripts/checks.json` removes `--owed=undo,steps,quick` from `node scripts/setundo.mjs`.

Measured:
- `npm run setundo` before: `3 of 9 failed` (`undo`, `steps`, `quick` failed; with `--owed=undo,steps,quick`: `all 6 passed, 3 owed`).
- `npm run setundo` after: `all 9 passed`.
- `npm run setlist`: `26/26 checks passed`.
- `npm run assistant`: `All passed.` (including `PASS  each of the page line's 20 mutants of app/editNow.ts turns it red`).
- `npm run lint`: `exit 0`.
- `npm run sizes`: `all passed`.
- `npm run checks`: `ok   the manifest parses: 651 checks on 65 shards ...`.
- `npm run planlog`: `planlog: all ok`.

## Notes
- **37x-12e-e**: fixed in `src/app/editNow.ts` and `src/app/useSetActions.ts`; `--owed=undo,steps,quick` removed from `scripts/checks.json`.
