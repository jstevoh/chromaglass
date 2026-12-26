# Archive: 52. Light and lens as a photograph sees them (continued)

The closed items of [`docs/plan/52-photoreal-light-2.md`](../52-photoreal-light-2.md), moved here whole by `node scripts/planarchive.mjs`
and kept for reference. Ids are unchanged: `grep -rn '<id>' docs/plan/` finds an item here or
in the live file. Stories moved before 2026-11-21 are in `docs/plan-shipped.md`, under the same numbers.
- **52-8c** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-52-8c-back-plate-caustics.md`). (S, open): the clear oil's own caustics on layer 1. Its wall light (`wallLight1`)
  is gated by `sharp1` and layer1.ts's lines that read it are pinned by a regex check; it draws
  the first-order lines only. Trace it as layer 0 is, then retire the gate.
  - 2026-12-25, #2332: main's manifest of checks went red while this PR waited ("lab48 18.4 min"): the   caustics lines (2.2 minutes) and `bubblelevel` (3 minutes) were merged into lab48 seven   minutes apart, each inside the 18 minutes alone. `caustics` moves to lab6 here (13.0 to   15.2 minutes), lab48 stands at 16.2, and `npm run checks` is green again.
  - 2026-12-25, #2332: its check (`npm run caustics`, 2.2 minutes) moves from `lab48` to `lab6` here. Two   merges eleven minutes apart on 2026-12-25 each put a check in `lab48` (2.2 and 3 minutes), which   then added to 18.4 where a part may hold 18, so "The manifest of checks" read red on main and on   every pull request that took main. After the move `lab48` holds 16.2 minutes and `lab6` 15.2.   Nothing the check runs or asks has changed.

- **52-8e** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-three-stuck-checks.md`). (S, open): `npm run surface` line (f) is red on main (394b352, "moved -0.258 px
  against 0.288"), the same with and without this change; find the merge behind it with
  `npm run culprit -- --check surface`.
  - 2026-12-25, #2332: any look under Physical with dye on a sloping surface loses the bright ring round the dye's edge.

- **52-9b. Motion blur from the shutter.** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-shutter-blur.md`). A turntable turning at ω carries a point r from its
  axis ω·r·t across the frame in a shutter open t: the cleanest known answer for a check (an
  arc that long, none on the axis, its length doubling with the shutter angle). Then the
  flow's own velocity through the same shutter. Check owed, and a design first (found
  writing 52-9c's check, 2026-12-14): the camera draws one moment and knows no velocity.
  The check wants the shutter's time (a frame's share of the refresh, or a Shutter
  setting) and the liquid's speed in plate pixels a second handed to the camera (the
  solver's velocity or, for the turntable alone, Auto Spin's ω); until those are named
  the lab cannot lay a known motion and read its arc, so it is not briefed.
  - 2026-12-25, #2326: shipped apart (#2311), checked and not touched here.
  - 2026-12-25, #2332: Two faults the check found in the first version: weighing taps in the canvas's own code values lost 7% of the light on an 8 bit canvas (now ×1.000), and a stall of a few seconds left the shutter blind to the liquid for its whole next exposure (now a gap over a quarter of a second starts the measure afresh).
- **52-9d. Colour fringe from the glass on the Classic camera — lateral half shipped (#1610)** — **Shipped** 2026-12-25, #2326 (`docs/plan/log/2026-12/25-52-9d-axial-colour.md`).: lateral and axial colour
  from its Abbe number under Physical, as the physical types draw it (`caScale`, `abbeV`),
  in place of `rad · 0.0035 · chromatic`. Lateral half built in `src/lib/lens.ts`
  (`CLASSIC_PHYSICAL_SPEC`, `abbeLateralShift` with `V = 58`, `dispersionScale = 0.35`)
  and `src/gpu/wgsl/camera.ts` (`physicalCa`); `npm run classiclens` passes `4/4` without
  `--owed=fringe` (`0.0121` at `0.2` and `0.4`, `0.0060` at `0.5`). *Check for the lateral half (2026-12-14, PLAN
  50r-3): `npm run classiclens`, red on main, in `checks.json` as `--owed=fringe`; the build
  takes the id out.* Pass mark, dots at 0.2 and 0.4 of the frame read in light: the blue's
  radial lead over the red as a share of the height, Δr/r = 0.35 / V_eff (V 58, the
  Standard's dispersion scale; `effectiveAbbeV`), 0.0121 at Chromatic 1 at both heights and
  0.0060 at 0.5, each within 15% (main 0.0014 and 0.0028, growing as the height's square).
  Held always: the Standard on its law (0.0140 at both, law 0.0140) and Light Classic's old
  fringe. Read in light, not in the finished 8 bits: the finish's shoulder flattens a
  white dot's core and read there the Standard came back 0.0136 and 0.0145. Axial colour
  (each colour in focus at its own depth) has no check yet: the physical types do not draw
  it either, and a singlet's f/V focus shift would put red and blue 19 mm apart at the dish's
  framing, so which glass (an achromat's secondary spectrum or a singlet's) is a choice to
  make with the check.
