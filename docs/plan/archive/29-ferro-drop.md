# Archive: 29. The closeup's ferrofluid drop: a bead dragged through dye (asked 2026-10-11)

The closed items of [`docs/plan/29-ferro-drop.md`](../29-ferro-drop.md), moved here whole by `node scripts/planarchive.mjs`
and kept for reference. Ids are unchanged: `grep -rn '<id>' docs/plan/` finds an item here or
in the live file. Stories moved before 2026-11-21 are in `docs/plan-shipped.md`, under the same numbers.
- ~~**29c-7. A resting drop dissolves into its halo.**~~ **Shipped** (#373; `npm run ferrorest` 4/4; the deep plate's `phaseCH` stays as on `main`, under **29c-1**). Story in `docs/plan-shipped.md` §29c-7 (moved 2026-10-29, 19m-2).
- ~~**29c-8. A dragged drop loses its trailing rim to the oil's return flow.**~~ **Shipped** (#495; two-phase carry, `phaseVelocity` in `src/gpu/wgsl/fluid.ts`; `npm run ferrodrag` 3/3 on the Mac GPU). Story in `docs/plan-shipped.md` §29c-8 (moved 2026-10-29, 19m-2).
- ~~**29c-10. `ferrodrag` joins CI.**~~ **Shipped** (`npm run ferrodrag` on the show shard, `ferrohold` 5/5 on Metal). Story in `docs/plan-shipped.md` §29c-10 (moved 2026-10-29, 19m-2).
- ~~**29c-11. On Metal, the Thin-Gap-off line cannot tell the review's fix from its absence.**~~ **Shipped** (`npm run ferrodrag -- --thinoff` in CI, Metal 5/5). Story in `docs/plan-shipped.md` §29c-11 (moved 2026-10-29, 19m-2).
- ~~**29a-11.**~~ **Shipped** (this PR; `npm run ferrodrop` 12/12). The drop is no longer clipped
  to a fixed gap: `wgsl/ferroDrop.ts` and `src/gpu/ferroDrop.ts` read the live squeeze field
  from `view.w`, keep `h` under `0.95 · gap_live` by pushing excess out to neighbours through a
  conservative Baiocchi obstacle solve ($\phi \ge 0$, $h = h_0 + \Delta\phi$, 4-level FMG
  Red-Black SOR) so $\int h\,dA$ is conserved to 100.00%, and `packVelDrop` writes
  `z = min(h + FILM_H0 * max(phase - 1, 0), gap_live)`. `FerroDrop.read()` and `lab.dropSurface()`
  now return both `h` and `z`. Updates 29a-3. (38v, from RS-21.)
- ~~**29a-13. The Magnet's domes were one black in the closeup.**~~ **Shipped** (the owner,
  2026-11-01: "Let's make sure we have 3d in the macro view"; `npm run ferrodrop` 11-13).
  The drop's reflection is worked in light and encoded as a camera records it, so a dome's
  steep sides show the lit liquid round them as a dark gloss. Story in
  `docs/plan-shipped.md` §29a-13.
- ~~**29c-14**~~ **Shipped (#1169).** **`npm run ferrodrift` reads the plate's bounds on its first reading only.** Found
  2026-11-29: main's thin-gap band page blew up 1.5 s in on two of two Mac runs (coverage far
  outside 0..1, bubbles 37 → 128) and the check passed on the wreck. Every reading should be held
  to the plate's bounds and a fixed bubble count, so a blown-up page fails rather than passes.
  *Shipped* (2026-11-29): a new line holds every reading on every page to its first reading's
  grid, its ferrofluid within half to twice the first reading's share (a blown-up solve reads back
  as 0, since the phase kernels zero what is not finite), the disc 0 to 1, its mean distance on
  the plate, and each top-up of the bubbles setting down at most half the eight spots; the pull
  is unread (so the band's and the old plate's lines fail) on a page that leaves them.
- **29a-9.** — **Shipped** 2026-12-19, #1773 (`docs/plan/log/2026-12/19-29a-9-beadbilinear.md`). A drop reads the flow from its nearest cell (`beads.ts`), so its speed
  steps as it crosses a cell's edge; sample the velocity bilinearly, as the solver's
  advection does.
  - 2026-12-19, #1773: `docs/plan/29-ferro-drop.md` named `beads.ts` from before 19ai-10 extracted the frame-loop bead step into `src/sim/beadStep.ts`; `BeadField.step` still accepts a generic velocity callback while `sampleBeadFlow` in `src/lib/beadFlow.ts` (re-exported from `src/lib/beads.ts`) replaces `sampleBeadCell` in `src/sim/beadStep.ts`.
  - 2026-12-19, #1773: Check line owed is filed in `docs/plan/needs/29a-9-beadbilinear.md`.
