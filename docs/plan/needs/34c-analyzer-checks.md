# 34c: check line owed for Mixer analyzer row and phone Segmented view picker
Need: check
Item: 34c
Waits: a check line in `scripts/mixer.mjs` / `scripts/phone.mjs` verifying with a test tone that `desk-mixer-analyzer-spectrum` peaks in the tone's band, `desk-mixer-analyzer-goniometer` draws a vertical line for a mono tone with zero per-frame DOM mutations/re-renders, and `phone-mixer-analyzer-view` switches one view at a time on the phone Mixer sheet with 48 px unclipped tabs
Added: 2026-12-19
