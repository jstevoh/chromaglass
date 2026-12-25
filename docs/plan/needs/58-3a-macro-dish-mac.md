# 58-3a: the frame budget of Macro's own dish on the Macs
Need: mac
Item: 58-3a
Waits: 58-3a (until the oil's tension holds at 25 mm the step there runs away)
Added: 2026-12-23
Mac: any
Run: npm run macrodish

Readings owed:
- `npm run macrodish` on the MacBook Pro and the Air once 58-3a lands: the three lines' ms a step
  on Metal. The cloud lab (software WebGPU, N=192) reads 778 ms on the 200 mm plate, 463 ms on the
  25 mm dish with the oil's tension off and 4722 ms with it on (the runaway's substeps). The pass
  mark is the 25 mm dish's step within the plate's frame budget on both Macs.

Reading 2026-12-24 on the MacBook Pro at `fda70ed91` (screen on: lock flag absent, display on, checked before the run; plan log `docs/plan/log/2026-12/24-late-mbp-air-readings.md`): `macrodish` 4 of 4. 200 mm, tension on: fastest flow 0.951 then 1.02 mm/s, 4 ms a step. 25 mm, tension off: still, 3 ms a step. 25 mm, tension on: 0.117 then 0.102 mm/s, 4 ms a step, capillary 20.9 cells. The dish's step sits within the plate's budget on the MacBook Pro; the Air's reading is still owed.
