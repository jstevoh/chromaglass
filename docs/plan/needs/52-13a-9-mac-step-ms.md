# 52-13a-9: Classic 512² with bubbles step milliseconds before and after air tile skipping
Need: mac
Mac: any
Item: 52-13a-9
Run: npm run stages -- --kernels --grid 512 --seconds 14 --looks classic
Waits: 52-13a-9 confirmation of the real GPU step-time saving (SwiftShader's timing spread is too wide to measure it)
Added: 2027-01-02

The Air's baseline reading at 512² with air on the plate is in `docs/plan/log/2026-12/27-52-13a-8-kernel-timer.md` (2026-12-27, `09831f7`): Classic 109.3 ms split / 86.8 ms whole, 8.2 steps/s, with the air's bookkeeping kernels at 28.3 ms (`airDonorStart` 13.8, `airGiveSub` 9.3, `airDonorSub` 5.2) and the three `...SubAir` carries at 45.8 ms (`bodyAdvectSplitSubAir` 22.5, `mixAdvectSubAir` 12.0, `bodyAdvectSubAir` 11.3).

Run the same command on `main` before and after 52-13a-9 merges (or compare against the recorded baseline above on the same Mac) with bubbles live on Classic at 512², and record the step's milliseconds (whole and split), the carries' substeps line, the pace, and the milliseconds for `airTileMark`, `airGiveSub`, `airDonorStart`, `airDonorStartSplit`, `airDonorSub`, `airDonorSubSplit`, `bodyAdvectSplitSubAir`, `bodyAdvectSubAir`, and `mixAdvectSubAir`.
