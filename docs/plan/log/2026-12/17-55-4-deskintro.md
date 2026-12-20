# 55-4: desk first-visit plate hint and No sound chip

Ships: 55-4

Added a one-time three-line first-visit hint over the desk's plate and replaced the Silent grey Sound dot in the desk header with a labelled chip that opens Sound:

- `src/components/desk/DeskPlateHint.tsx`: `DeskPlateHint` and `DESK_HINT_KEY` (`chromaglass-desk-intro`, registered in `src/lib/showKit.ts` `LEFT_OUT`), mounted from `src/components/desk/Desk.tsx`. On a machine's first visit to the desk, portals a `pointer-events-none` three-line hint (`Drag on the plate to pour` / `Pick a look` / `Space sends it`, `13px`, `text-text-2`) at the bottom of `desk-preview` (`z-[25]`, above the framed plate canvas `z-20` and under floating panels `z-30`). Stays up across tab switches until the first `pointerdown` on `#liquid-canvas` or `#liquid-canvas-draft`, then dismisses and stays gone on subsequent visits.
- `src/components/desk/DeskHeader.tsx`: when `soundOn` is false, `dot-sound` renders as a pill chip (`No sound · pick a source`, with inner `no-sound-chip` span) that opens Sound (`onSound`). Hides the `Search` button's word below `2xl` while the chip is shown and uses tighter cluster gap (`gap-1`) so 1440×900 stays unfolded (`level 1`, `40px` gap to `desk-tabs` measured on scratch run). Inside the folded `Status` list (`dot-fold-list`), `dot-sound` stays a compact `No sound` row so the popover stays over the right column and clear of `plate-frame`, and `dotSet` keeps `level === 2` when `dots.rec` turns on while already folded so `dot-fold` is not remounted under the cursor.
- Measured after final edit: `npm run layout` (`86/86 layout checks passed`), `npm run readable` (`all passed`, `123 views`), `npm run intro` (`14/14 checks passed`).

## Found
- **55-4a** (S, open): add a permanent check line for `55-4` asserting the desk's three-line `desk-plate-hint` on first visit (gone at first canvas stroke and on reload) and the visible `No sound · pick a source` header chip opening Sound (`docs/plan/needs/55-4a-deskintro-check.md`).

## Notes
- **55-4**: phone's first-visit hint (`src/components/phone/PhonePlay.tsx`) is untouched; `npm run phone` ran partway before a server restart interrupted the run.
