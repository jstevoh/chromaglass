# 52-13a-5, 52-3a: what other Metal work suggests for speed and new looks

Ships: none

The owner asked whether research into how others push heavy visuals on Metal would turn up
speed or new looks worth having. This entry files what it found, ranked, each marked before or
after the Jan 19 launch. No code changed.

Where we stand first, so nothing here is re-proposed: the Mac app already runs the one shared
WGSL engine on Dawn into IOSurfaces on a CAMetalLayer (13-native-6a/6b); a Metal port of the
solver was measured no faster and dropped (13-native-10, per-dispatch cost within 3% across
Metal, WebKit and Chromium); f16 and subgroups are already probed (52-11); the projection is
Jacobi plus multigrid V-cycles, thinSolve is flexible CG (48t-9); red-black sweeps already run in
the dye slump and the ferro drop; caustics exist on the web plate, and the Metal ray plate
(52-13c) path-traces from the camera; MetalFX is lane L5b / 13.8b. Four kernels are 68-75% of
an MBP step, so the cheapest real win is knowing which limit those four hit.

Ranked:
1. **Before launch:** the counter trace 52-13a-5, unblocked by macOS 27's `metalperftrace`
   (needs file below; taken in the MBP readings batch).
2. **Before launch if L5b has room, else first after:** 52-3a, now simpler on the Dawn plate.
3. **After launch, once the trace says so:** 53-59 smoother, 53-60 f16 coarse levels.
4. **After launch:** 52-13z light-side caustics on the ray plate.
5. **After launch, research:** 53-61 learned preconditioner on the M5's neural accelerators.
6. **The owner's call:** MetalFX frame interpolation on the live plate (needs file below).

## Found
- **52-13z** (M, open, after launch): light-side caustics on the Metal ray plate. 52-13c traces
  paths from the camera, which finds a caustic only when a path happens to hit the lamp through
  the liquid's curved surface, so focused light comes out noisy or missing. Trace photons from
  the lamp through the same surface (Metal's ray intersector, the same acceleration structure),
  splat where they land on the floor plate, and read that map in the camera pass: the real
  optics of a lens-shaped meniscus focusing a lamp, not a painted glow. Judge against 52-13p's
  moving-plate denoiser on the MBP.
- **53-59** (S-M, open, after launch, waits on 52-13a-5): red-black (or four-colour) Gauss-Seidel
  as the smoother in the projection's V-cycle in place of damped Jacobi. Gauss-Seidel halves the
  error per sweep that Jacobi does in about two, and the red-black split keeps it parallel; the
  dye slump and ferro drop already run it. Same Poisson equation, same answer, fewer sweeps.
  Worth it only if the trace shows the V-cycle's smoothing sweeps among the four heavy kernels.
- **53-60** (S-M, open, after launch, waits on 52-13a-5): f16 storage for the coarse multigrid
  levels only, the fine level and the residual kept f32. This is the "mixed-precision multigrid"
  the Not-doing list holds until the counter trace: do it only if the trace says those levels
  are memory-bound. Pass bar: the projection's divergence after the solve no worse than today's.
- **53-61** (M-L, open, after launch, research, Mac only): a learned preconditioner for the
  pressure solve, run on Metal 4's tensor path (the M5's neural accelerators). Unlike the
  "neural pressure solvers" in Not doing, it only picks the starting guess or the smoother's
  weights; the exact solve still runs to the same tolerance, so the physics is unchanged and a
  bad guess costs only iterations. Measure sweeps saved against the net's own cost before any
  shipping work.

## Notes
- **52-13a-5**: macOS 27 adds `metalperftrace`, a command-line GPU trace that WWDC26 says
  exports per-shader limiter counters, which `xctrace` would not (the block since 12-06). Dawn's
  shaders also need labels or every one shows as `dawn_entry_point`. Before launch, in the MBP
  readings: `docs/plan/needs/52-13a-5-metalperftrace-mbp.md`. Its table decides 53-59, 53-60 and
  53-8 (stage B row 8: pass fusion and half precision).
- **52-3a**: on the Dawn plate the fix is small: `DawnPlate.swift` reads only
  `maximumPotentialExtendedDynamicRangeColorComponentValue`, once at open (6b-10), and
  `screenRange.ts` still reports `null`. Send the live `maximumExtendedDynamicRangeColorComponentValue`
  to the helper whenever the screen changes it, and tone-map to that. Fits L5b (P3) if it has
  room this week, else first after launch.
- **53-2**: the smoother and the f16 coarse levels found here (53-59, 53-60) are the concrete
  forms of what 53-2's Not-doing line holds until the counter trace.
- **52-13p**: MetalFX's denoiser takes a mask of pixels already clean; the liquid's still
  regions could pass it to save denoise work on a moving plate.
- **13.8b**: MetalFX on macOS 26+ also does frame interpolation. The Not-doing list rules
  interpolation out for films (it invents motion); whether the live plate on a 120 Hz screen may
  use it is the owner's call: `docs/plan/needs/13.8b-frame-interpolation-owner.md`.
