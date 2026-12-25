# 52-4e-2: is the shaken dish's lensing drawn twice under Light = Physical?
Need: check
Item: 52-4e-2
Run: npm run surface
Waits: a measure first (a lab probe), then a thread that owns `src/gpu/wgsl/plateFaraday.ts` and `plateThinFilm.ts`
Added: 2026-12-25

Under Physical the surface pass lays the wave on layer 0's height, so the traced light (the
surface buffer's tail, read when the throw is not zero) already holds the wave's caustics. The
display then also applies `faradayOver` (`coversOver` in `src/gpu/wgsl/plateThinFilm.ts`, on
`U.faraday > 0.5` with no test of the light model), which reads the wave's own ray map
(`faradayH`, PLAN 48f-11). With both on, the wave's bright lines may be counted twice. Not
measured: a probe renders a known wave under Physical with the throw at 0 and off 0, and
compares the plate's contrast over the wave with the ray map's alone. If it is twice, the fix
is one owner for the wave's light under Physical (the trace, which also sees the oil and the
top), and `faradayOver` stands down when the trace ran.

The plan row's own proposal (a local law, `1 - lens * kappa` from the surface buffer) is not
the fix: 48f-11 replaced that law with the ray map because it drew dark bands at the folds.
The buffer's `kappa` half float has no reader on the display side today.
