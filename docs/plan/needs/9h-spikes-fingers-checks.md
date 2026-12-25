# 9h: decide the spikes and fingers lines the thin walls turn red
Need: check
Item: 9h
Waits: Claude Code to read `npm run spikes` and `npm run fingers -- --owed=far` on #2200's branch (`antigravity/feed-9h-thickwalls`) against `main` on a real GPU, and to decide line by line which reds pin `main`'s coarsened walls (a check move, with its control) and which are the change breaking something (a fix on the branch). #2200 stays open and unmerged until then.
Added: 2026-12-25

1. **`scripts/fingers.mjs`:** #2200 reads 4/7. `free.end.width > 0.02` pins the wide walls (it measures 0.0180 where a 16-cell labyrinth's half-period is about 0.0164). The held/free ratio reads 0.85 inside its 0.75 to 1.33 band, so `far` would leave `--owed`. The ring count reads 1/16/24/12, and the control at 0.8 of the spike onset reads 5/0/0/0 where it asks no fingers: say whether fingers under the onset are real under the full coil field or a fault.
2. **`scripts/spikes.mjs`:** #2200 reads 4/7. Held close under a pool it stands 5 domes 0.029 apart in 3 pieces, 2.5 feet read lit against the tops, and the second finger stands 4 domes with 3 lit. Say which bars follow from the sharp-interface amplitude and which show the domes breaking up.
3. **Readings to retake on the final head (`c93f94d6`):** `thickwalls`, `ferrolook`, `maze`, `domes`, `ferropour`, `ferrodye`. The ones in #2200's body were taken before `MAZE_UNIFORM` went from 0.45 to 1.
4. Magnet Garden and Ferro Paint change how they look with this; `docs/judging.md` asks the owner's eyes for a look change, so film both before and after.
