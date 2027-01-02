# Antigravity notes 2026-12-27
Ships: none

## Notes
- **19ak-59c** (2026-12-27, no code changed): blocked on the owner's decision that the item itself names (`docs/plan/19-checks-build-plan-5.md:155-159`, left open by #2308); laws 3 and 16 of `scripts/bubbleoptics.mjs` (lines 163–165 and 316–338, which also pin `let lampM = ...` in `src/gpu/wgsl/bubbleOptics.ts:333`) require the yes/no critical-angle cutoff on the wall's mirrored ray, while `19ak-59c` fixes no red check (`bubbleround` line 5 read `5.87` either way in #2308) and changing it would dim the outline's outer thread between `s = 0.912` and `~0.95` in water. Cleared by the owner deciding whether to restate laws 3 and 16 for Fresnel reflection on the mirrored ray, then having Claude Code update `scripts/bubbleoptics.mjs` alongside `src/lib/bubbleOptics.ts:219-233` and `src/gpu/wgsl/bubbleOptics.ts:288,333`.
