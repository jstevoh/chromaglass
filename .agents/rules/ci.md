---
trigger: model_decision
description: "Rules for .github/**, scripts/checks.json, scripts/reach.mjs and scripts/deploygate.sh: CI and the Mac runner. Read before changing those files."
---

Generated from .claude/rules/ci.md by npm run rules; edit that file, not this one.

# CI and the Mac runner

`checks.yml` runs on every PR, in `Main checks` (`mainchecks.yml`, one run per batch of merges to main, started by `scripts/mainchecksdue.mjs` and never cancelled) and in the full sweep (`sweep.yml`, by hand and at a release's cut only since 19ak-95b): `Measure` (ubuntu, 43 parts since PLAN.md 19ak-57)
and `WebGPU (macOS)` (Metal, sharded; the full sweep only, with `mac` ticked, on the MacBook Pro, since PLAN.md 50h-10). **A PR runs one job, `Measure` (the
typecheck, the build, the quick node harnesses, about six minutes; its slow checks and all of `sound` only when the diff is
theirs, `scripts/prchecks.mjs`, PLAN.md 19ak-20b), and no Mac shard; the rest of `logic` and `sound`, the browser, lab and Mac checks
run on main only** (PLAN.md 19ak-20, the owner, 2026-11-22): `Main checks` runs the lab and
browser checks its merges reach when they are few and no Mac shard, and `sweep.yml` runs every
part (the Mac shards when asked), with `npm run culprit -- --reds` on a red (19ak-70, 2026-12-21; no watchdog re-runs). So before pushing a
change the plate draws, run its lab or harness yourself (`npm run quick`, the `look`
skill). What each part runs is `scripts/checks.json`; what a PR runs is
`scripts/reach.mjs`; when a deploy trusts a PR's run, or skips the
checks, is `scripts/deploygate.sh` (which since 19ak-21 only decides whether a deploy
publishes anything); the MacBook Pro takes the
full sweep's Mac shards under its own label unless `scripts/maclanes.json` holds it for a
rehearsal or a show, and never a PR's or a deploy's (`docs/mac-runner.md`); a reading or a show
job goes ahead of them with `maclock run --priority reading|show`. The whole account is
`docs/ci.md`; read it when a run or a deploy needs explaining. When CI is red, use
`.claude/skills/steward/` (drive a red PR to green).
