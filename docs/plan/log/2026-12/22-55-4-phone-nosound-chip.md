# 55-4: phone header No sound chip (desk half already shipped in #1696)

Ships: 55-4

The desk half of **55-4** (`DeskPlateHint` and the `DeskHeader` `"No sound · pick a source"` chip) already shipped on 2026-12-17 in `#1696` (`docs/plan/log/2026-12/17-55-4-deskintro.md`), and its permanent check **55-4a** shipped in `#1706` (`scripts/deskreachDeck.mjs`). Checking `src/components/phone/` showed no `"No sound · pick a source"` chip while the source is Silent.

- `src/components/phone/PhoneStage.tsx`: added a `phone-no-sound-chip` button on a second left-aligned row inside `PhoneHeader` whenever `p.audioSource === 'none'`. Tapping it opens the Sound sheet (`onOpenSound`), matching the desk chip's `"No sound · pick a source"` wording and 32 px pill appearance inside a 48 px touch target. Placing it on its own left-aligned row avoids narrowing `phone-look-button` at 390 px and keeps the midpoint gap across the top row landing on the plate (`scripts/phone.mjs`). `PhonePlay.tsx` is untouched because it has no sound source picker and sits close to the 70% portrait plate floor.

## Notes
- **55-4a**: already shipped in `#1706` (`scripts/deskreachDeck.mjs:180-266`), which deleted `docs/plan/needs/55-4a-deskintro-check.md`; `docs/plan/55-ui-red-team.md` still lists it open.
- **55-4**: Source = None at open is unchanged.
