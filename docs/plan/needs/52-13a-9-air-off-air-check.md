# 52-13a-9: a check that the air's bookkeeping costs nothing where there is no air
Need: check
Item: 52-13a-9
Waits: Antigravity's build of 52-13a-9 (the air's kernels leave a tile without air at once)
Added: 2026-12-27

The build has no Mac in it, so its check must fail today on the lab's software GPU. On a real GPU the air's kernels are 28.3 ms of Classic's 109.3 ms step at 512² (`docs/plan/log/2026-12/27-52-13a-8-kernel-timer.md`); the software GPU has no timestamps, but its time follows the work done, so a ratio in one process reads the same thing.

The check to write: on a made thin-gap plate (128² or 256², a still pool with one push so the carries take a few substeps), time a median step with no air, then the same plate with one small bubble (under 2% of the tiles), in the same process and in turn several times over. Line 1, owed: the plate with the bubble steps within 1.15 of the plate without. Line 2, the control: a plate half covered in air steps slower than the plate with none (so the line can fail). Line 3: the fields after 30 steps of the bubble plate are the same numbers as today's (a saved digest), since where no air is the give is exactly one. Write down the ratio it reads today in the check's comment and in the brief.
