# 16e: wait on 16d (four plates) and check line owed for remote 2-plate level move
Need: check
Item: 16e
Waits: 16d (up to four plates in engine/GPU/types) before 16e can add rows 3-4; check line owed in scripts/remotemix.mjs moving plate B's level slider from the remote and verifying B changes while A stays unchanged
Added: 2026-12-19

1. `16e` ("A row per plate in the Mixer", step 6) depends on `16d` ("Up to four plates") landing first in `src/engine/`, `src/gpu/`, and `src/types.ts`. On `main` today (`layerCount` 1..2), `Front Plate` and `Back Plate` already each have their own row, level, and grade across the desk, Settings, the phone, and the remote.
2. Check line owed: in `scripts/remotemix.mjs`, with two plates on (`look=comet`), step `remote-mixer-panel-backLevel` from the remote and assert `backLevel` changes on the display while `frontLevel` stays unchanged (today `remotemix` steps `frontLevel` by slider and `backLevel` by its take button, not by `backLevel` slider).
