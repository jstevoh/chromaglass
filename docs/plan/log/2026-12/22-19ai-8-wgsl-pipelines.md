# 19ai-8: Build pipelines in npm run wgsl (audit, no code changed)

Ships: none

**19ai-8 audit (2026-12-22, no code changed)**: blocked on the repo rule that Antigravity never writes or edits checks (`AGENTS.md`, `docs/handoff.md`). `19ai-8` changes only `scripts/wgsl-entry.ts` (and `scripts/wgsl.mjs` if needed), which is the `npm run wgsl` check registered in `scripts/checks.json` (lines 2071 and 4896, `browser` and `show` shards). Claude Code updating `scripts/wgsl-entry.ts` to create each shader's pipeline alongside module `getCompilationInfo()` clears `19ai-8`.

## Found
(none)

## Notes
- **19ai-8**: Checked against `origin/main` (`56edee548`) and PR history: `19ai-8` (`npm run wgsl` passing shaders that fail to build a pipeline) has not shipped; earlier PRs referencing `19ai-8` (such as #558) are for the separate shipped `App()` hook split.
  - `scripts/wgsl-entry.ts:154-159` calls only `device.createShaderModule({ code, label })` and `await m.getCompilationInfo()`. Only `--time` (`timeStrip`, lines 92-135) calls `device.createRenderPipelineAsync(...)`, and only for three Classic `plate.display` variants.
  - `src/gpu/wgsl/` currently has no `var`, `let`, or `const` named `from` or `pass`.
  - Tracked in `docs/plan/needs/19ai-8-wgsl-pipelines.md` (coordinate with `52-11b-2`, `docs/plan/52-photoreal-light-3.md:73`, which also asks Claude Code to update `scripts/wgsl-entry.ts`).
  - `npm run wgsl` was not run on this Mac because `node scripts/maclock.mjs status` reported `deploy: held by owner-mac (began 707s ago)` with 2 jobs queued.
