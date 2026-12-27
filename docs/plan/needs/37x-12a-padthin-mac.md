# 37x-12a: shear-thinning pad on Metal (cost and before/after reveal film)
Need: mac
Mac: mbp
Item: 37x-12a
Run: npm run padthin
Run: npm run shearthin
Run: npm run logoreveal
Run: npm run logoreveal -- --keep
Waits: the step cost on Apple Metal at 512² with a shear-thinning pad down (Shear Thinning dial at 0, comparing against a plate with no pad and against a Newtonian pad) and a before-and-after film of the Logo Reveal showing the hold and the rods' release with the thinning pad (`n = 0.3`), plus `padthin` and `shearthin` readings on Metal.
Added: 2026-12-25

Already measured here: `padthin` (5/5 on SwiftShader, drag falling to 0.343 at step 4 and 0.058 at step 21), `shearthin` (8/8 on SwiftShader, line 1 bit for bit), `logoreveal` (21/21 on Metal: hold 0.931 at 2 s, release 0.373 at 5 s vs 0.40 on main, dye kept 0.989), `logoreveal --keep` (19/19 on Metal: 0.91 at 6.25 s, 0.419 at 9.25 s, dye kept 0.987), `inktitle --thin --part=flow` (3/3 on Metal: 0.727 at 2.5 s, gone at 5 s, 829.1 of 862.9 kept), `inktitle --thin --part=still` (3/3 on Metal), and `inktitle` (7/7 on Metal).
