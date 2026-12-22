# 38g-2: Facets and Plateau borders drawn (audit, no code changed)

Ships: none

**38g-2 audit (2026-12-22, no code changed)**: blocked on two walls: (1) no check exists in `scripts/` or `scripts/checks.json` to measure facets, Plateau borders, `dropWall` arcs, stretched ellipses, or `SPLIT_D` necking on a jammed raft in the lab (Antigravity never writes checks), and (2) drawing stretched pockets from `packedShape` (`src/lib/bubbles.ts:177, 583-586`) changes the cross-domain export signature between `src/sim/` and `src/gpu/` (`setBubbles` in `src/gpu/fluid/fields.ts:604` and `src/gpu/air.ts:213`, called from `src/sim/speciesPoll.ts:207`, plus `AirGeo`'s per-bubble layout in `src/gpu/air.ts:28, 160` and `src/gpu/wgsl/bubbleShape.ts:53, 87-105`, since `src/gpu/wgsl/plateFields.ts:20` caps `bubbleShape` at 40 entries while `AIR_LOOK_SPAN` is 512). A Claude Code jammed-raft check failing on `main` and an approved `setBubbles` / `AirGeo` shape (after open PR #1870 on `38h-16b` clears `bubbleShape.ts` / `bubblesDrops.ts` / `bubbles.ts`) clear `38g-2`.

## Found
(none)

## Notes
- **38g-2**: Verified open on `origin/main` (`61b617d60`) and not yet shipped in any PR (only PR #603 references it, from the original `38g` split).
  - Tracked in `docs/plan/needs/38g-2-jammed-raft-check.md`.
  - Open PR `#1870` (`claude/project-thread-u3h0hh`, `38h-16b`) currently modifies `src/gpu/wgsl/bubbleShape.ts`, `src/gpu/wgsl/plate/bubblesDrops.ts`, `src/lib/bubbles.ts`, `scripts/bubblelook.mjs`, `scripts/bubblephysics.mjs`, and `scripts/bubbleround.mjs`.
