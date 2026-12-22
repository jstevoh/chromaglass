# 22o: run sloshgpu and wgsl on the Mac GPU after cut-cell rim
Need: mac
Mac: any
Run: npm run sloshgpu
Item: 22o
Waits: one `npm run sloshgpu` and `npm run wgsl` run on PR #1907 confirming Tint compiles `src/gpu/wgsl/slosh.ts` and the GPU dish matches `src/lib/slosh.ts` cell by cell
Added: 2026-12-22

PR #1907 adds merged cut-cell rim geometry to `src/gpu/wgsl/slosh.ts` matching `src/lib/slosh.ts`
(pure float32-vs-float64 parity of `hostOf` across all 4096 cells verified in Node: `mismatches: 0`,
`unmerged: 0`). Local `npm run sloshgpu` timed out waiting on `owner-mac`'s deploy shard, and local
`npm run wgsl` hung in this shell without completing. Run `npm run sloshgpu` (and `npm run wgsl`)
on the Mac once the GPU is free, and delete this file when both pass.
