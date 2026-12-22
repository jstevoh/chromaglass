# 19ai-8: create pipelines in npm run wgsl
Need: check
Item: 19ai-8
Run: `npm run wgsl`
Waits: Claude Code to update `scripts/wgsl-entry.ts` (and `scripts/wgsl.mjs` if needed) so `npm run wgsl` creates each shader's pipeline as well as calling `getCompilationInfo()`
Added: 2026-12-22

1. **Check-only item (Claude Code lane):** `npm run wgsl` is a registered check in `scripts/checks.json` (`browser` shard line 2071, `show` shard line 4896), and `AGENTS.md` / `docs/handoff.md` reserve editing checks to Claude Code.
2. **Current state on `origin/main` (`56edee548`):** `scripts/wgsl-entry.ts:154-159` calls only `device.createShaderModule({ code, label })` and `await m.getCompilationInfo()`. Only `--time` (`timeStrip`, lines 92-135) calls `device.createRenderPipelineAsync(...)`, and only for `plate.display`'s `whole`, `unstripped`, and `stripped` Classic lean variants. No `var`, `let`, or `const` named `from` or `pass` is currently in `src/gpu/wgsl/`.
3. **What is needed:** Create each compute/render pipeline (for example using `layout: 'auto'` with each shader's actual entry points and target formats — note `src/gpu/wgsl/caustic.ts` has `vs`/`vsSplat` and `fs`/`fsSplat`, and render shaders like `plate.display`, `tank.draw`, `rings.draw`, `glint.lens`, `projector.lens` need render pipeline descriptors), check pipeline creation errors / validation scopes as well as module `getCompilationInfo()`, and keep a red control proving a reserved word or over-limit binding fails `npm run wgsl`. Note `52-11b-2` (`docs/plan/52-photoreal-light-3.md:73`) also assigns a `scripts/wgsl-entry.ts` update to Claude Code.
