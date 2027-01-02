# 57-70: wire At the Drop (dropMove, dropAmount) into the frame, desks, phone, remote and Lava Pop

Ships: 57-70

Wires `src/lib/dropMoves.ts` (shipped in #2639) into the app so a look can pick a move at a song's drop:

- Added `dropMove?: DropMoveId` (default `'none'`) and `dropAmount?: number` (default `1`, range `0..2` from `DROP_AMOUNT_RANGE`) to `VisualizerSettings` and `DEFAULT_SETTINGS`, validated in `sanitizePatch`, `scripts/sanitize.mjs` and `scripts/fileFormatSchemas.mjs` (`vite.config.ts` exports `DROP_MOVE_IDS` for the schema generator).
- Registered `dropAmount` as MIDI-learnable in `src/lib/midi.ts` (`PATCH_MASTERS` and `LEARNABLE_SETTINGS`), `src/lib/deskPins.ts` (`SECTION_OF`), `src/lib/sceneMap.ts` (`NOT_A_TARGET`), `src/lib/controlHelp.ts` and `src/lib/drift.ts`.
- Added `dropMoveRef: Box<DropMoveState[]>` to `src/engine/state.ts` and `StepRefs`, and a new `src/engine/frame/dropMove.ts` helper called once per active frame in `src/engine/frame/step.ts` before the step loop (passing `realDt` from `src/engine/frame/loop.ts`). It calls `dropMoveStep` for every move including `'none'` so mid-flood changes drain at `FLOOD_ML_S`, reads the song shape, events and bar grid (falling back to 2 s when tempo is unknown), sums `out.liquidMl` and `out.turbulenceScale` into a reused scratch copy of the folded per-layer settings clamped to their dial ranges (returning the original object untouched when both are 0), and sums `out.hand` into `fluid.coverHand` for the duration of `fluid.step` without mutating settings.
- Added the "At the Drop" `<select>` menu (reading `DROP_MOVE_IDS` and `DROP_MOVES` for labels and hints, 48 px high on phone and remote) and `Drop Amount` slider (disabled while At the Drop is `none`) beside Rock Style in `src/components/settings/MotionSections.tsx`, `src/components/phone/PhoneRockStyle.tsx` and `src/components/RemoteControl.tsx`.
- Set Lava Pop (`classic`) to `dropMove: 'stir', dropAmount: 1` in `src/presetsPace.ts`; left `src/presets.ts` untouched. No other look changes.
- Documented At the Drop and Drop Amount in `docs/guide.md`, ran `npm run helppage -- --write` (unchanged), and removed `--owed=wiring` from `scripts/checks.json` on `npm run dropmoves`.

## Found
None.

## Notes
- **57-70c**: still open; a film of None, Flood and Stir at amounts 1 and 2 on Lava Pop on the MacBook Pro waits in `docs/plan/needs/57-70-drop-moves-film.md`.
