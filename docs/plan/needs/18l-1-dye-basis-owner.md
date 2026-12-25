# 18l-1: three dye channels or six for real dye spectra
Need: owner
Item: 18l-1
Waits: the owner's choice between a fitted three-channel absorbance basis and six dye channels, read beside 18l-2b's Mac framecost
Added: 2026-12-25

Real dye spectra (18l-1) cannot be built until one thing is chosen, and it is the owner's
because it trades how true the colours mix against what every frame costs.

- **Three channels (K = 3)**, a fitted smooth basis in place of `dyeAbsorbances`
  (`src/lib/dye.ts`), the solver's dye textures as they are. The palette comes back within
  rms 0.0058, worst 0.0328 (Limpid Green); yellow over cobalt turns green (hue 159°), which
  it does not today. It cannot show a dichromatic liquid changing hue with depth
  (pumpkin-seed oil 56° to 50° where the real spectrum goes 52° to 26°), and it leaves no
  room for five independent inks or blacklight (47c).
- **Six channels (K = 6)**, half as many dye channels again (two `rgba16float` textures).
  Palette rms 0.0017, worst 0.0106; the dichromatic shift within 2° of the real one
  (51° to 28°). It costs solver memory and passes on every frame, which is what 18l-2b's
  `npm run framecost` on the Mac measures and what 53-19 gates the build on.

What the choice needs in front of it: 18l-2b's framecost reading for six channels on the
MacBook Pro at the show's resolution. Once chosen, the build is 18l-1's own split (red checks
in `scripts/linearlight.mjs` and `scripts/colours.mjs` first, then the basis, then Spectral
Optics' presets).

The numbers are the basis study of 2026-12-10 written under 18l-1 in
`docs/plan/18-physics-3.md`; nothing has been measured again here.
