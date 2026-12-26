# 38q-2: what the closeup's lens costs a frame on a real GPU
Need: mac
Mac: any
Item: 38q-2
Run: npm run framecost -- --looks macro-bead --seconds 20 --query "set=lensType=macro_1_1&set=macroDepth=1" && npm run framecost -- --looks macro-bead --seconds 20
Waits: the display pass's time with the macro lens wide open against Classic's on the same look (38q-2c: whether the 24-tap ceiling holds 60 a second at the show's size, or the pyramid is needed first)
Added: 2026-12-25

With a camera lens picked in the closeup, a layer out of focus is decoded 8 to 24 times a pixel
(`CLOSE_LENS_MAX_TAPS` in `src/lib/closeupLens.ts`); a layer in focus, and every look with no lens,
once as before. The cloud lab draws on software and cannot say what that costs. Read the `passes`
block's display line in both runs. If `--query` does not carry both settings, set Lens Type to
Macro 1:1 and Depth / Focus to 1 by hand in the second window.
