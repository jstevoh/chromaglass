# 38x-6: phone patch view for every cord on a look

Ships: 38x-6

Replaced `HAND_SLIDERS` in `PhoneStage.tsx` (which only turned `bloom`, `pulse`, and `press`) with `PhonePatches` (`src/components/phone/PhonePatches.tsx`), listing every cord in `settings.sceneMappings` on the phone's Sound sheet with its Depth slider (`-1..1`), Size (`reachOf`) for hands, and Volume (`dropperOf`, `0..HAND_VOLUME_MAX`) for non-reagent pours, editing the same `sceneMappings` array the desk's patch bay reads and writes.

## Notes
- **38x-6**: check lines for `scripts/phone.mjs` (listing every cord of Bass Drop and Classic at 390x844 and matching Depth/Size/Volume with the desk's patch bay) requested in `docs/plan/needs/38x-6-phonepatch-check.md`.
