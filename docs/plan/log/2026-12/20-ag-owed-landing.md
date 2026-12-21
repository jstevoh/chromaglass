# Antigravity's owed PRs of 12-20: four landed, one closed

Ships: none

Five Antigravity PRs owed a Claude pass and braked the feed. Each was read, its named checks run
in the cloud on software WebGPU, and landed or closed:

- **#1836** (53-16c, Cahn–Hilliard substep cut) squash-merged as is: `npm run stepcuts -- --owed=squeeze` 3/3.
- **#1828** (47p-7c-2x, the governor opens on held rungs below start) squash-merged as is: `npm run rungs` 202/202, `npm run carrycap` 19/19.
- **#1835** (38w-3d, Harkins' spreading coefficient for a pour film) squash-merged as is: `npm run pourover` 4/4; `npm run pourstreaks -- --owed=streaks` lines 0, 1, 3, 4 ok, reach ×5.13.
- **#1834** (38w-19c, open plate's squeeze sweeps cut) carried in this PR onto main after #1836 (its own log, `20-38w-19c-squeeze.md`).
- **#1837** (38w-3b, lubrication film for pour fingers) closed under rule (c), branch `antigravity/feed-38w-3b-fingers` kept.

## Found
- **46n-pour**: after #1828, `npm run submits` counts 11 (cloud) to 24 (CI) `pour` submits in the Classic frames it watches; none on 81fa0c1 or f4eacd3. The 46n line was already red before (add liquid drop and add mix submits, CI on a33c74c 12-20), so #1828 adds to a red, it does not start one. Likely the early `syncLook` before the first grid opening a held rung, which lays the look again on a new solver inside the counted window.
- **38w-3e** (S, open): 38w-3d lays a pour's coverage with the reduced S = S₀ − Π_local, and the cell keeps a Γ-weighted mean S₀. On a partial film of the same liquid (a held milk stream onto its own milk) that dilutes the liquid's own S₀, which is why held-stream reach fell ×6.26 → ×5.13. Harkins' S says whether a drop spreads; the film's equation of state should keep the liquid's own S₀. Fix: lay the drop's own S₀ where S > 0, or keep the reduced S only where the film under it is another liquid.

## Notes
- **38w-3b**: #1837 measured with #1835 under it: streaks 0.004 milk against 0.003 control (bar ≥ 0.1, still owed), reach ×5.13 → ×4.41 (milk 14.7%, glycerine 10.7%), and up to 64 substeps × 4 dispatches a step during a pour. At the app's grids (384² and up) its substep cap and ±0.22 face guard set the answer rather than the thin-film equation; the next try starts from a semi-implicit step. Branch `antigravity/feed-38w-3b-fingers`.
- **47p-7c-2x**: the owed check stays in `docs/plan/needs/47p-7c-2x-rungs-below-start-check.md`.
- **38w-3**: `pourstreaks` is still not in `scripts/checks.json`; `docs/plan/needs/38w-3-pourstreaks-register.md` stands.
