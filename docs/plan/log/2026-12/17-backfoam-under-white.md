# 47b-11: the back foam's law and swap were reading white, not the lens

Ships: none

47b-11's E and F read green with the change below; it ships once the owner agrees to it.

`npm run backfoam` on main failed five lines: at Light 0 E (law 0.117 against back sharp 0.152,
wall blurred 0.170) and F (0.126 against 0.220, 0.160), at Light 1 E (0.158 / 0.186 / 0.203),
the k-fit (best k 0.92, rms 0.175) and F (0.163 / 0.249 / 0.200). First the probes the brief asked
for: zeroing the back ring light reaches the picture; the back filter does not under dark field
(the front is black at layer 1, so the filter multiplies nothing); bloom and colour fringing never
reach the lab's picture at all (the lab has no post chain). That is why the earlier probes
"changed nothing".

The residual was clipping. About half the flat picture's pixels sit at white: Classic's grade
clamps at the lamp's white before the focus pass blurs the back, so a boxed back next to a clipped
front cannot add up the way the law says, and the residual sat within 5 px of clipped pixels.
Lifting the clamp made it worse (0.192): the 8-bit picture clips the blurred light instead. At the
light ×0.5, 5% of the flat picture still clipped; at ×0.35 none did, and the law read 0.027.

The change, in `scripts/backfoam.mjs` only: E and F photograph Foam Light with the composed light
scaled by 0.35 before the grade (a check-only build swap of one line of
`src/gpu/wgsl/plate/display.ts`), a new line asks that none of those pictures has a channel at 250
or over while the same flat picture as it ships does (16.6% of channels at Light 0, 2.4% at
Light 1), another that the under pictures are the shipped plate stopped down (the front equal to
the byte twice, mid-grey following the shipped at correlation 0.993 / 0.982, median ratio 0.37 /
0.35), and E's fit keeps the shipped picture's black cells. A–D still read Foam Light as it ships.
The run takes 17.5 min on SwiftShader (a third lab); the manifest says 18, timeout 30. After: the
law and swap lines all pass; Light 0 law 0.027 (0.211 / 0.243), swap 0.027 (0.304 / 0.235);
Light 1 law 0.081 (0.224 / 0.254), k-fit best k 0.88 rms 0.027, swap 0.133 (0.301 / 0.248).

## Found
- **47b-11f** (S, open, owner): *Classic's headroom to the focus pass.* Classic clips the scene at
  the lamp's white before the focus pass (`gradeOut`, display.ts), so any back light behind a white
  front is lost before it is blurred; Physical keeps 64× headroom. Whether Classic should keep
  headroom to the focus pass is a look question for the owner.
- **47b-11g** (S, open): *The check's back is a plain box.* Light 1's law residual (0.081) is three
  times Light 0's; part of it is 52-6's refraction offset, which `npm run backfoam`'s model of the
  back leaves out (zeroing the offset cut Light 1's residual cells from 0.113 to 0.096 at ×0.5).

## Notes
- **47b-11**: no plate code changed; the red was the check photographing white. The lab's picture
  has no bloom or colour fringing, so a probe of either reads nothing there. The change of what
  E and F photograph waits on the owner (docs/plan/needs/47b-11-backfoam-under-white.md).
