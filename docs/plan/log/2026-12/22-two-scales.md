# 58: two scales, Regular and Macro, in place of the free 1x to 16x zoom

Ships: none

The owner asked whether the app should have a Macro mode and a Regular mode instead of the free
Macro Zoom, since the zoom does not work well. Measured why: the 0.2 m dish on the 192-cell grid
is about 1 mm a cell, so at 16x the frame is about twelve cells, and the flow, menisci and bubbles
stay at the whole plate's scale while the camera magnifies them. Water's capillary length (2.7 mm)
is about three cells, so the surface-tension physics a real macro shot shows happens below what
the solver sees. The owner chose two modes, a short zoom (about 1x to 2x) in each, and a cut
between them (2026-12-22). New section 58 (`docs/plan/58-two-scales.md`) and its PLAN.md row.

## Notes

- **58-1** goes to Antigravity: the switch on today's engine, proved by the desk, panel and phone
  checks. 58-2 and 58-3 are solver work and stay with Claude.
- **58-1** Three built-in presets sit in the closeup today (`macroZoom` 2.1, 3.5, 2.1 in
  `src/presets.ts`); the mapping puts them in Macro.
- **47a** Fine Detail stays: Macro's own solver (58-3) is what gives it a field to be fine over.
