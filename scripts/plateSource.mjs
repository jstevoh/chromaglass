/*
  The plate shader's source as the checks read it: `src/gpu/wgsl/plate.ts`
  and the pass / include files it was split into under `src/gpu/wgsl/plate/`
  (PLAN 50e-1).

  Fifteen checks hold the plate shader to account by reading its WGSL source as
  text (because node has no GPU or because the check asserts how the shader is
  wired): `plate` reads `bicubicSigned`, `areacords` reads `indicatorScale`,
  `panel` reads `kaleidoPhase`, `lampTint` and the vignette blend, `cellride`
  reads `cellField` and `fluidFlow`, `linearlight` reads `onGround`/`groundOf`,
  `benday` reads `BENDAY_ROWS`/`BENDAY_DOT`, `hdr` reads `gradeOut`/`pictureOut`,
  and `airlens`/`droplens` read the lens constants.

  Reading `plate.ts` alone after the pure move finds only the top-level
  assembler. Reading `plate.ts` then every `.ts` file under `src/gpu/wgsl/plate/`
  in name order keeps every moved block intact and whole, the same shape as
  `appSource.mjs` (19ai-8) and `settingsSource.mjs` (19ai-9).
*/
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/** The files, from the repository root: `src/gpu/wgsl/plate.ts`, then `src/gpu/wgsl/plate/*` by name. */
export function plateFiles(root = process.env.INIT_CWD ?? process.cwd()) {
  const parts = readdirSync(join(root, 'src/gpu/wgsl/plate')).filter(f => /\.ts$/.test(f)).sort().map(f => `src/gpu/wgsl/plate/${f}`);
  return ['src/gpu/wgsl/plate.ts', ...parts];
}

/** Their text, joined; `read` takes a path from the root (the check's own reader, so its root holds). */
export function plateSource(read = (p) => readFileSync(join(process.env.INIT_CWD ?? process.cwd(), p), 'utf8'), root = process.env.INIT_CWD ?? process.cwd()) {
  return plateFiles(root).map(read).join('\n');
}
