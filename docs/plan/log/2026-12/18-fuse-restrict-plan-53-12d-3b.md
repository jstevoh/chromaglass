# 53-12d-3b: the last two solve fusions, hsRestrict0 into hsRestrict and carryPlan into carryCourant

Ships: 53-12d-3b

**53-12d-3b.** The two fusions 53-12d-3 left because harnesses read their names. Each pair was one
pipeline's work in two kernels, and each is now one kernel that its args switch between the two
jobs, with the same dispatches, the same sizes and the same order, so the step asks two pipelines
fewer to compile (the thin gap's kernels, `THIN_GAP_KERNELS`, 16 to 14) and does the same work.

- `hsRestrict` (src/gpu/wgsl/thinGap.ts) now restricts the finest level as well as the coarse ones:
  `A.a.x` below one half is level 0 (the plate's own sums, `hsSums0`, with the open rim's edge and
  the divergence texture), above it a coarse level's size. One binding list for both: level 0 binds
  the plate's buffers where a coarse level binds its own, and the slots each does not read get the
  zero buffer. The mode is uniform over a dispatch, so the branch costs nothing a thread could see.
- `carryCourant` (src/gpu/wgsl/fluid/carry.ts) carries the plan as `carryPlanOnce`: its plan
  dispatch (`A.a.x`, the substep's most, above zero; the Courant pass's is zero) runs the old
  carryPlan body verbatim on the first thread of its one workgroup and returns; the Courant dispatch
  runs as before. The plan's bindings come first so `runCarryPlan`, `planCarry` and `carryheld`
  bind the same list with one texture appended (the ride, or a blank where nothing reads it).

The harnesses check the same things on the fused kernels, never less:
- `encode-solve` counted V-cycles by the pipeline label `hsRestrict0`. It now counts `hsRun`'s
  level-0 restrictions by their args' label (`args hs restrict 0`, counted in `scripts/encode.mjs`
  without an allocation, and only when the call really dispatched, so a missing pipeline reads zero
  cycles rather than a cycle that never ran): one a cycle, the same bar. A rename reads zero and fails.
- `substeps` held carryPlan's text to `sub[4] += ...` against CARRY_CLAMP and, by its absence from
  `REBUILD_OK`, to never building the faces. It now cuts `carryPlanOnce`'s body out of carryCourant
  by its braces and holds it to both, more tightly: the body must read the kept `faces[]` and call
  nothing but WGSL's own functions and `courantShift` (whose own calls are held the same way), so a
  helper that rebuilt faces fails by name; and the solver's source must lead the Courant pass's args
  with 0 (both places) and the plan's with `CARRY_COURANT`, above zero, so each dispatch runs its
  own half. A body not found reads as empty, which fails.
- `onepass` needs nothing: its per-level tail matches the coarse levels' args, which are unchanged,
  and level 0's restriction was never in that tail.
- `carryheld` builds `carryCourant` for its plan checks and binds the appended texture.

Measured here (software WebGPU): `substeps` 17/17, `encode -- --owed=h2c2` 23/23 with the thin
step at 193 dispatches as on main (128 direct, 65 indirect), the same work in two fewer pipelines.

## Notes
- **53-12d-4**: Classic's asked count before its first step (`openingtime --bar`) should read two fewer
  wherever both kernels were in the ahead list; read on main's Mac run, not here.
