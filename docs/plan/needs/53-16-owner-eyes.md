# 53-16: the owner's eyes on the stirred plate at the show's resolution
Need: owner
Item: 47z-2c
Waits: visual review of stirred oil breakup, drop edge crispness, Film Hold push, and sealed-bottle behavior at show resolution
Added: 2026-12-18

Replaces Cahn-Hilliard `mixMu` + `mixUpdate` on oil with Jain (2022) conservative phase-field sharpening (`mixPhase`, `MIX_PHASE_EPS = 0.5`, half a Cahn-Hilliard step before it `MIX_PHASE_CH = 0.5`, `MIX_PHASE_GAMMA = 0.0012` m/s, `MIX_PHASE_FLOW = 1.0`).
