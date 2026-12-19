# 50e-6c: the particles' fold is a lean-display gate

Ships: 50e-6c

The plate's decode (decodeFluidParts in wgsl/plate/view.ts) took one branch for the particles and the
closeup's fine dye together, `if (U.particles > 0.001 || fine)`, and inside it chose fineRaw or
foldRaw. The lean display can fold only a stand-alone test, and `false || fine` is not one, so every
look's lean display kept foldRaw though only two of the owner's looks set particles (the default is 0).
The fold now has its own `else if (U.particles > 0.001)` beside fineRaw, starting from `folded = raw`:
inside the branch "not fine" already meant "particles on", so the whole display is the same program.
`U.particles > 0.001` is gate 37 (may: particles above 0, corded by it). With it shut the dead else-if
is stripped and foldRaw with it; the outer test stays, written `false || fine`, for the fine dye.

Measured (cloud, SwiftShader):
- `npm run wgsl`: 67 lean displays compiled at 79.7-101.7 KB before, 69 at 79.2-101.7 KB after.
- Classic's lean text 84,393 -> 83,851 bytes; foldRaw named 2 -> 0 times (with particles up: 2, kept).
- `npm run wgsl -- --time`, Classic's stripped display, 12 rounds each, main and branch interleaved:
  pipeline median 1,762 ms before, 1,758 ms after. Half a KB of 84 is under the compile's noise here.
- Draw ms: unchanged by design. The fold sat behind a uniform branch that a look with particles at 0
  never took, so the gain is compile text only, and no lab reads a draw the split could change.
- `npm run finedye -- --out`, main against branch: all four frames (still and stirred, Fine Detail 0
  and 1) byte-identical; the check passes on both.
- `npm run leandisplay` (both shares): 37 gates found in 75 places; all 48 looks, plate and closeup, drawn by its lean
  display with the same bytes as the whole one (Classic, mushy-mushy and soapy-mess, the two particle
  looks, among them), and the controls.

## Notes

- **50e-6c** The gate is corded by particles, so a cord that raises particles on a look that ships it
  at 0 falls back to the whole display for that frame, as every other gated effect does.
