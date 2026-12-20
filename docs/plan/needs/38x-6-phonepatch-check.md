# 38x-6: check lines for the phone patch list
Need: check
Item: 38x-6
Waits: Claude check lines in scripts/phone.mjs for the phone patch list
Added: 2026-12-19

`PhonePatches` (`src/components/phone/PhonePatches.tsx`) replaced `HAND_SLIDERS` in `PhoneStage.tsx`, listing every cord on a look with Depth, Size (hands except Bottle) and Volume (pours). Add check lines to `scripts/phone.mjs` verifying at 390x844 that Bass Drop (16 cords) and Classic (8 cords) list every cord with the right controls, and that turning a cord's Depth on the phone updates the value shown in the desk's patch bay.
