#!/usr/bin/env node
/**
 * What a thin step's carries cost, held (PLAN 52-13a-1, 52-13a-4).
 *
 *   npm run substeps                 the lab's Classic plate, 256², 60 steps
 *   npm run substeps -- --grid 128   smaller and quicker
 *
 * On the Air at 768² four carries are about four fifths of a Classic step
 * (the advect dye, mix, carry heat and surfaceHeight stages, `npm run
 * stages`), and each costs what one substep costs times how many substeps
 * carryPlan chose. Both of those grew without anyone seeing it: the step
 * went from about 9 to 17 ms to 88 to 140 on the same machine between the
 * table in docs/webgpu-plan.md and the native Metal spike (PLAN 52-13a),
 * and the substeps from 3 to 13–33. Milliseconds on the Air swing ±10 a run
 * and the lab's SwiftShader says nothing about Metal's, so this holds the
 * two things that set the carries' cost and do not swing:
 *
 * 1. What a substep reads. Every carry in the plan reads each face from the
 *    buffer carryCourant keeps (PREBUILT_FACE in src/gpu/wgsl/fluid/shared.ts),
 *    four loads a cell, not THIN_FACE's rebuild of it from the ride, the
 *    solve's faces, the gap and the mobility, about thirty-six. Read from the
 *    kernels' own text: a carry that builds its faces again (a new kernel
 *    written from THIN_FACE, an Air wrapper that brings the rebuild back)
 *    fails here by name. carryCourant must still write the buffer, or the
 *    carries read last step's faces.
 *
 * 2. How much carrying a step asks. The lab's Classic plate, pressed every
 *    ten steps and rocked, as `npm run splitcarry` drives it: each step the
 *    substeps carryPlan chose (readCarry) and how many carries ran in them
 *    (carryRuns), so the carried cell-substeps a step, Σ n·N² over the
 *    carries. A rise in either, a carry added to the plan or the plan asking
 *    more substeps of the same plate, is the step's cost rising, and fails
 *    past the bars below until the PR that raises it says why and moves them
 *    (under `Check changes:`).
 *
 * The bars are today's (2026-11-29, main c594a3fc) with room for the
 * plate's chaos, not a target: the thread "Find why the solver step got ten
 * times slower" owns why n is what it is, and lowers them when it is fixed.
 */
import { openLab } from './lab.mjs';
import { build } from 'esbuild';
import { pathToFileURL } from 'node:url';
import { mkdirSync, readFileSync } from 'node:fs';

const argOf = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
};
const N = Number(argOf('grid', 256)) || 256;
const STEPS = 60;
/*
  Measured at 256² on SwiftShader, 2026-11-29, main c594a3fc and the branch
  of 52-13a-1 alike (their fields are the same to the bit): substeps median
  3, largest 11 (a press's first steps; Courant median 0.57, largest 4.38),
  3 carries a step (the dye's shares in one pass, the heat, the mix; the
  surface's height carries its own way, surfaceHeight.ts), 12.2 grids of
  carried cell-substeps a step. The substeps' bars are those with two odd
  counts of room (n is odd, and Metal's rounding moves a chaotic plate's
  presses a little); the carries' is the count exactly: a carry more in the
  plan is a design change, never weather. Other grids print only.
*/
const BARS = {
  256: { medianN: 7, grids: 22, carries: 3 },
};
/*
  maxN 15 -> 20 (the owner, 2026-12-09, PLAN 38w-37): the mix is carried as
  a volume since, its Courant number counted in the gap's own units, so the
  one step of a capillary pinch where the gap is thinnest takes more
  substeps: 17 on one machine, 19 on SwiftShader here; the median stayed 3.
  The bar keeps one count of room over the highest read.

  The largest step's bar replaced by the run's total (the owner,
  2026-12-14, PLAN 38w-7): the carried cell-substeps a step over the 60
  steps, in grids, bar 22; the largest step is printed only. The largest
  was one step's luck. A press every ten steps on a rocked plate of ten
  drops is chaotic past step fifty, and within a few steps of sixty it
  meets a fast burst whose one step asks 23 to 33 substeps: on this
  plate's seed main meets it at step 79, the round-cells branch at step
  59; on seed 11 main meets it inside the sixty steps (33, against the old
  bar of 20). Read at 90 steps on four seeds (SwiftShader, 256², each tree
  with its own lab bundle) the branch carried 3,078 substeps against
  main's 3,114, and the total over the sixty steps read, in grids a step:
  main 19.3, 21.1, 16.9, 18.5 (seeds 7, 11, 23, 41), the branch 19.9,
  19.3, 16.4, 18.4. So the total is the step's cost, the number this check
  holds, and moves a few percent by seed where the largest moves threefold.
  22 is main's on the measured seed with the room its own seeds take
  (21.1); a carry more in the plan reads a third more (26), and a plan
  asking two counts more substeps a step about as much.
*/
/*
  How far the colour moved, the mean |Δ| of its first channel a cell over
  the 60 steps, measured on main c594a3fc with every carry building its own
  faces (SwiftShader, 256²): 0.27273. The branch that made the carries read
  carryCourant's gives the same to the bit. With the carries bound to the
  solve's faces (hsFlow) in carryFaces' place, the fault the kernels' text
  cannot see, it reads 0.38120, 40% over; zeros would leave the colour
  where it was laid. 2% is room for another adapter's rounding of a chaotic
  plate, and twenty times under that fault.

  Measured again on dfee113 (2026-12-23): 0.27854. #1872 (42a-1) made every
  dish a clock glass, 3 mm in the middle and 1 mm at the rim, so the plate
  this colour rides moved: 0.27273 → 0.27904 at #1872 itself (its parent
  7d9dcab reads 0.27273 to the five figures), 2.3% over the old number and
  red, and 0.27854 by dfee113. Nothing in the carries' faces changed there:
  the dish did. The fault the line is for (hsFlow bound in carryFaces'
  place) read 40% over on the flat plate and was not measured again on the
  dish: a 2% move of the plate is far inside that, so the room keeps its
  meaning unless the dish shrank the fault twentyfold.
*/
const MOVED = { 256: 0.27854 };
const MOVED_TOL = 0.02;
const BARS_AT = '2026-11-29, main c594a3fc: median 3, largest 11, 3 carries; the total from 2026-12-14, main 18d4110: 19.3 grids a step';

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

// 1. The kernels' text.
mkdirSync('node_modules/.cache', { recursive: true });
const out = 'node_modules/.cache/substeps-kernels.mjs';
await build({
  stdin: { contents: "export { KERNELS } from './src/gpu/wgsl/fluid'; export { THIN_FACE, PREBUILT_FACE } from './src/gpu/wgsl/fluid/shared'; export { SURFACE_KERNELS } from './src/gpu/wgsl/surfaceHeight'; export { CARRY_COURANT, CARRY_SUBSTEPS, CARRY_CLAMP, carrySubstepsAt } from './src/gpu/fluid/constants';", resolveDir: process.cwd(), loader: 'ts' },
  bundle: true, format: 'esm', platform: 'neutral', outfile: out, logLevel: 'warning',
});
const { KERNELS, THIN_FACE, PREBUILT_FACE, SURFACE_KERNELS, CARRY_COURANT, CARRY_SUBSTEPS, CARRY_CLAMP, carrySubstepsAt } = await import(pathToFileURL(out).href);
// The cap and the clamp in cells a step on this grid, from the solver's own constants (PLAN 53-2): 33 substeps up to 384², in proportion above (PLAN 47p-7c-2w-d).
const BARS_CAP = carrySubstepsAt(N), CAP = CARRY_COURANT * BARS_CAP, CLAMPED = CARRY_CLAMP * BARS_CAP;
// And the maze's sixths and their air's give, which run after carryCourant and read its faces too (PLAN 19ak-38d-2f).
const PLANNED = ['bodyAdvectSub', 'bodyAdvectSubAir', 'bodyAdvectPairSub', 'bodyAdvectPairSubAir', 'mixAdvectSub', 'bodyAdvectSharpSub', 'bodyAdvectSharpSubAir',
  'bodyAdvectSplitSub', 'bodyAdvectSplitOnSub', 'bodyAdvectSplitSubAir', 'bodyAdvectSplitOnSubAir', 'airGiveSub', 'bodyAdvectThin', 'bodyAdvectThinAir', 'airGiveThin'];
// What only the rebuild has: the cell's velocity from the solve's faces, and the ride read for the face.
const REBUILDS = /fn tfCell\(|fn tfFlow\(/;
/*
  The kernels that still build their faces, and why each may: carryCourant
  builds the ones the rest read (the hand's sixths and the Labyrinth's
  path, airGiveThin, bodyAdvectThin and its Air kernel, read them too
  since PLAN 19ak-38d-2f, and are in PLANNED above); phaseFaces builds the ferrofluid's own, once a step,
  on its own rest gap (A.a.w) and its own phase velocity, and phaseAdvect and
  phaseAdvectPlan read those (PLAN 52-13a-6, landed by #1261: before it the
  two carries built them in every substep and stood on this list in its
  place). wetCourant measures the air edge's fastest face for the wet
  carry's own substeps (PLAN 38r-16), and may not read carryFaces for two
  reasons in the physics and the order of the step. It runs in the `wet`
  stage, before the dye's carries are planned, so carryFaces there still
  holds the step before's faces (the fault the colour line below catches).
  And the air edge rides velForced, the glass's drift and all, because the
  wet field is never shifted by whole cells as the dye is (driftShift):
  carryFaces are built on velRide, the flow less that drift, so on a
  drifting glass the two sets of faces differ by the drift itself. Sharing
  one set would need the carry plan moved ahead of the wet stage and the
  edge taken onto the dye's ride, a change to how the edge moves, not to
  this list (PLAN 19ak-39b). Any other kernel that builds them fails here by
  name, so a new carry written from THIN_FACE cannot slip past a hand-kept
  list.
*/
const REBUILD_OK = ['carryCourant', 'phaseFaces', 'wetCourant'];
const missing = PLANNED.filter((k) => typeof KERNELS[k] !== 'string');
const rebuilt = PLANNED.filter((k) => typeof KERNELS[k] === 'string' && (REBUILDS.test(KERNELS[k]) || !KERNELS[k].includes(PREBUILT_FACE.trim())));
check(`every carry in the step's plan reads the faces carryCourant kept (${PLANNED.length} kernels)`, !missing.length && !rebuilt.length && !REBUILDS.test(PREBUILT_FACE),
  missing.length ? `no kernel ${missing.join(', ')}: a carry was renamed, name it here` : rebuilt.length ? `${rebuilt.join(', ')} build${rebuilt.length > 1 ? '' : 's'} its faces again` : 'none builds them again');
const stray = Object.keys(KERNELS).filter((k) => typeof KERNELS[k] === 'string' && REBUILDS.test(KERNELS[k]) && !REBUILD_OK.includes(k));
check(`no other kernel builds the thin faces again (${REBUILD_OK.length} may, each for its reason above)`, !stray.length && REBUILD_OK.every((k) => typeof KERNELS[k] === 'string'),
  stray.length ? `${stray.join(', ')}: read the step's faces (prebuiltFaces), or say here why it may not` : `the ones that may: ${REBUILD_OK.join(', ')}`);
const cc = KERNELS.carryCourant ?? '';
check('carryCourant keeps every face it builds, with the solve\'s P and the cell\'s summed outflow', cc.includes(THIN_FACE) && /var<storage, read_write> faces: array<vec4f>/.test(cc) && /faces\[p\.x \+ p\.y \* n\] = vec4f\(east, north, flow\[p\.x \+ p\.y \* n\]\.z, out\);/.test(cc)
  // And beside them what the cell's four faces carry out, which the carries hold each face's share of (PLAN 19ak-38d-2e, `npm run carryheld`).
  && cc.includes('let out = max(east, 0.0) + max(north, 0.0) + max(west, 0.0) + max(south, 0.0);'),
  'the carries read the buffer it writes; without the write they would read the step before\'s faces');
// The surface's height carries through its own faces (surfaceHeight.ts): the first substep keeps them, the rest read them.
const sa = SURFACE_KERNELS.surfaceAdvect ?? '', so = SURFACE_KERNELS.surfaceAdvectOn ?? '';
check('the surface\'s carry builds its faces in the first substep only', /faces\[idx\] = vec2f\(ce, cn\);/.test(sa) && /return faceCourant\(a, e, n\);/.test(sa)
  && /return select\(faces\[a\.y \* n \+ a\.x\]\.y, faces\[a\.y \* n \+ a\.x\]\.x, e\.x != 0\);/.test(so) && !/return faceCourant\(/.test(so) && !/faces\[idx\] =/.test(so),
  'surfaceAdvect keeps each cell\'s east and north Courant number; surfaceAdvectOn reads them and builds none');

/*
  And what it builds them FROM on a thin gap (PLAN 52-13a-2c, owed from
  52-13a-2b #1291). Before 52-13a-2b the surface's carry rebuilt the
  face velocity itself, from the [1 2 1]-smoothed velocity texture (the
  look of the flow, not the conserved flux the solve's faces are) or, on a
  thin gap, from the pressure and mobility again; since it, the thin branch
  (U.parity > 0) reads the face velocity carryCourant already kept in
  `carryFaces`, the same number every other carry in the plan reads, so the
  oil's height moves with the flow the solve conserved. The line above
  holds only that a Courant number is KEPT, which the old path did too, so
  a revert to rebuilding them from the velocity texture would pass it. This
  line reads the branch itself: inside `if (U.parity > 0u) { ... }` there is
  a load from carryFaces (west/south of the pair, x for east and y for north,
  signed by the step) and none of the rebuild's own names (tfCell, tfFlow,
  thinFaceVel, hsFlow, hsP), and the kernel binds carryFaces read-only.
  The same reader is run on two made copies of the kernel that do what the
  old path did (the branch never taken; the branch reading the velocity
  texture again), and must refuse both, or this line would be a regex that
  passes any text.
*/
const noComments = (t) => t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
const thinBranch = (t) => {
  const open = t.indexOf('if (U.parity > 0u) {');
  if (open < 0) return null;
  let depth = 0;
  for (let i = t.indexOf('{', open); i < t.length; i++) {
    if (t[i] === '{') depth++;
    else if (t[i] === '}' && --depth === 0) return { text: t.slice(open, i + 1), after: t.slice(i + 1) };
  }
  return null;
};
const REBUILD_NAMES = /\b(tfCell|tfFlow|thinFaceVel|hsFlow|hsP)\b/;
/*
  A load alone is not a read: a branch that loads carryFaces and then takes
  `ve` from the velocity texture, or multiplies it by nothing, loads too.
  So the branch must be this assignment, whole (the face of the pair's west
  or south cell, x for east, y for north, signed by the step), and nothing
  may set `ve` again between the branch and the clamp that returns it.
*/
const THIN_ASSIGN = /let f = carryFaces\[w\.y \* n \+ w\.x\];\s*ve = f32\(s\) \* select\(f\.y, f\.x, e\.x != 0\);/;
const readsCarryFaces = (kernel) => {
  const t = noComments(kernel), b = thinBranch(t);
  if (!b) return false;
  // The off-thin `else { ... }` that follows builds ve from the velocity texture, as it should; only what comes after it is checked.
  let rest = b.after.replace(/^\s*else\s*\{/, '{');
  if (rest.startsWith('{')) {
    let depth = 0, i = 0;
    for (; i < rest.length; i++) { if (rest[i] === '{') depth++; else if (rest[i] === '}' && --depth === 0) break; }
    rest = rest.slice(i + 1);
  }
  const tail = rest.slice(0, rest.indexOf('return clamp(ve'));
  return THIN_ASSIGN.test(b.text) && !/\bve\s*=/.test(tail) && b.after.includes('return clamp(ve') && !REBUILD_NAMES.test(t)
    && /@binding\(4\) var<storage, read> carryFaces: array<vec4f>;/.test(t);
};
const oldPaths = {
  'the thin branch never taken': sa.replace('if (U.parity > 0u) {', 'if (false) {'),
  'the load kept, the velocity texture read for ve': sa.replace(/ve = f32\(s\) \* select\(f\.y, f\.x, e\.x != 0\);/, 've = f32(s) * select(textureLoad(vel, w, 0).y, textureLoad(vel, w, 0).x, e.x != 0);'),
  'the load kept and thrown away': sa.replace(/ve = f32\(s\) \* select\(f\.y, f\.x, e\.x != 0\);/, 've = 0.0 * f.x;'),
  've set again from the velocity texture after the branch': sa.replace('return clamp(ve', 've = textureLoad(vel, a, 0).x; return clamp(ve'),
  'the load only in a comment': sa.replace(/let f = carryFaces\[w\.y \* n \+ w\.x\];/, '/* let f = carryFaces[w.y * n + w.x]; */ let f = vec2f(0.0).xyxy;'),
};
const stillRead = Object.entries(oldPaths).filter(([, k]) => k === sa || readsCarryFaces(k)).map(([n]) => n);
check('the surface\'s carry on a thin gap reads the faces carryCourant kept (carryFaces), not a rebuild of them (PLAN 52-13a-2c)',
  readsCarryFaces(sa) && !/carryFaces/.test(noComments(so)) && !REBUILD_NAMES.test(noComments(so)),
  'the thin branch of surfaceAdvect sets ve from carryFaces and nothing sets it after; surfaceAdvectOn reads only the kept Courant numbers');
check(`control: the old paths are each refused by that same reader (${Object.keys(oldPaths).length} made copies of the kernel)`,
  !stillRead.length, stillRead.length ? `passed: ${stillRead.join('; ')} (an edit found nothing to change or the reader accepts it)` : 'every made copy fails');

/*
  The plan was its own kernel, carryPlan, until PLAN 53-12d-3b folded it
  into carryCourant as carryPlanOnce: one pipeline, dispatched twice, its
  args' A.a.x choosing which half runs. So what this file asked of
  carryPlan's text it asks of that function's body, cut from carryCourant
  by its braces. Before the fold carryPlan stood on no list above, so the
  stray check held it to never defining the rebuild; carryCourant may (its
  courant half builds the faces everyone reads), so the plan's half is held
  here instead, more tightly: it reads the faces the courant half kept and
  calls none of the rebuild's functions. A body that is not found reads as
  '', which fails this and the clamp's count below, so a rename cannot pass.
*/
function fnBody(src, name) {
  const at = src.indexOf(`fn ${name}(`);
  const open = at < 0 ? -1 : src.indexOf('{', at);
  for (let i = open, depth = 0; open >= 0 && i < src.length; i++) {
    if (src[i] === '{') depth++;
    else if (src[i] === '}' && --depth === 0) return src.slice(open + 1, i);
  }
  return '';
}
const planBody = fnBody(cc, 'carryPlanOnce');
/*
  Building none, transitively: every function the plan calls is WGSL's own
  or courantShift (which reads only its argument), so a helper that called
  the rebuild from inside the plan fails here by name. Before the fold the
  stray check held the whole carryPlan kernel to this; a list of what the
  plan may call is the same hold on the part of carryCourant that is the plan.
*/
const WGSL_OWN = new Set(['abs', 'atomicLoad', 'atomicStore', 'ceil', 'clamp', 'f32', 'i32', 'u32', 'max', 'min', 'select', 'textureDimensions', 'textureLoad',
  'vec2i', 'vec2u', 'vec2f', 'vec3f', 'vec4f', 'floor', 'round', 'log2', 'exp2', 'sqrt', 'sign', 'bitcast', 'all', 'any', 'arrayLength']);
const PLAN_MAY_CALL = ['courantShift'];
// Comments are prose ("the most substeps (odd)"), not calls: strip them first.
const calls = (body) => [...new Set([...body.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, '').matchAll(/\b([A-Za-z_]\w*)\s*(?:<[^>()]*>)?\(/g)].map((m) => m[1]))].filter((f) => !['if', 'for', 'while', 'switch', 'return', 'loop'].includes(f));
const planCalls = calls(planBody).filter((f) => !WGSL_OWN.has(f));
const helperCalls = PLAN_MAY_CALL.flatMap((f) => calls(fnBody(cc, f)).filter((g) => !WGSL_OWN.has(g)));
/*
  And the two dispatches choose their halves by what the solver writes, not
  only by the shader's gate: the Courant pass's args lead with 0 (passes.ts
  planCarry and fields.ts's own), the plan's with CARRY_COURANT, which must be
  above zero. A Courant args with a nonzero lead would run the plan in every
  workgroup and never build a face; a plan args led by zero would build faces
  and plan nothing.
*/
const passesSrc = readFileSync('src/gpu/fluid/passes.ts', 'utf8'), fieldsSrc = readFileSync('src/gpu/fluid/fields.ts', 'utf8');
const courantArgs = [...passesSrc.matchAll(/arg\('carry courant', \[([^,\]]+),/g), ...fieldsSrc.matchAll(/arg\('carry courant', \[([^,\]]+),/g)].map((m) => m[1].trim());
const planArgs = [...fieldsSrc.matchAll(/arg\('carry plan', \[([^,\]]+),/g)].map((m) => m[1].trim());
check('the carry plan runs inside carryCourant (carryPlanOnce) and reads the faces it kept, building none (PLAN 53-12d-3b)',
  /faces\[[^\]]+\]\.x/.test(planBody) && !planCalls.some((f) => !PLAN_MAY_CALL.includes(f)) && !helperCalls.length
    && /if \(A\.a\.x > 0\.0\) \{\s*if \(li == 0u\) \{ carryPlanOnce\(\); \}\s*return;\s*\}/.test(cc),
  planBody ? `${planBody.length} chars of plan; it calls ${planCalls.join(', ') || 'only WGSL'}${helperCalls.length ? `; its helpers call ${helperCalls.join(', ')}` : ''}` : 'no fn carryPlanOnce in carryCourant');
check('the solver leads the Courant pass\'s args with 0 and the plan\'s with CARRY_COURANT, above zero, so each dispatch runs its own half',
  courantArgs.length === 2 && courantArgs.every((a) => a === '0') && planArgs.length === 1 && planArgs[0] === 'CARRY_COURANT' && CARRY_COURANT > 0,
  `courant ${courantArgs.join(' | ') || 'none found'}, plan ${planArgs.join(' | ') || 'none found'}, CARRY_COURANT ${CARRY_COURANT}`);

/*
  carryPlan counts a step as clamped past CARRY_CLAMP of a cell a substep
  (PLAN 53-2), which is only true while the carries' flux step clamps at that
  same number: its literal, in every kernel that carries in the plan.
*/
const FACE_CLAMP = /clamp\((?:ve |thinFaceVel\(|dot\()[^;]*?, -([\d.]+), ([\d.]+)\)/g;
const unclamped = PLANNED.filter((k) => {
  const at = typeof KERNELS[k] === 'string' ? [...KERNELS[k].matchAll(FACE_CLAMP)] : [];
  return !at.length || at.some((m) => Number(m[1]) !== CARRY_CLAMP || Number(m[2]) !== CARRY_CLAMP);
});
check(`every planned carry clamps a substep's face at CARRY_CLAMP (${CARRY_CLAMP}), the number carryPlan counts against`, !unclamped.length && /sub\[4\] \+= select\(0\.0, 1\.0, c > A\.b\.x \* A\.b\.y\);/.test(planBody),
  unclamped.length ? `${unclamped.join(', ')} clamp at another number: move CARRY_CLAMP with it` : 'carryPlan counts c > CARRY_CLAMP x the cap');

// 2. The lab's plate.
const { page, close } = await openLab();
const gpuErrors = [];
page.on('console', (m) => { if (/gpu error|device lost/i.test(m.text())) gpuErrors.push(m.text().slice(0, 200)); });
page.on('pageerror', (e) => gpuErrors.push(String(e).slice(0, 200)));
try {
  const r = await page.evaluate(async ({ N, STEPS, names }) => {
    const s0 = lab.look('classic').settings;
    const over = { ...s0, thinGap: 1, turbScale: 0 };
    await lab.create(N, N);
    const s = lab.solver();
    let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    for (let k = 0; k < 10; k++) s.addMix(0.2 + 0.6 * rnd(), 0.2 + 0.6 * rnd(), 0.04 + 0.04 * rnd(), { oil: 1 });
    await lab.step(1, over);
    const d = new Array(N * N * 4);
    for (let i = 0; i < N * N; i++) { d[i * 4] = (i % N) / N; d[i * 4 + 1] = ((i / N) | 0) / N; d[i * 4 + 2] = 0.5; d[i * 4 + 3] = 1; }
    lab.addDye(d); lab.flush();
    let seedA = 3; const rndA = () => (seedA = seedA * 16807 % 2147483647) / 2147483647;
    const ns = [], carries = [], courants = [];
    for (let k = 0; k < STEPS; k++) {
      if (k % 10 === 0) lab.sheetPress(0.3 + 0.4 * rndA(), 0.3 + 0.4 * rndA(), 0.6, 1e-6);
      lab.sheetStep(); lab.flush();
      const t = k / 60;
      const before = s.carryRuns;
      await lab.step(1, { ...over, smearX: 8, rockX: 0.2 * Math.sin(2 * Math.PI * t / 3), rockY: 0.2 * Math.cos(2 * Math.PI * t / 3) }, true);
      const c = await s.readCarry();
      ns.push(c ? c.n : 0); courants.push(c ? c.courant : 0); carries.push(s.carryRuns - before);
    }
    // How far the colour moved, against where it was laid: what the faces carried it by.
    const f = await s.readField('dye');
    let moved = 0;
    for (let i = 0; i < N * N; i++) moved += Math.abs(f[i * 4] - d[i * 4]);
    /*
      The cap's counts (PLAN 53-2), after the measured run so they move none
      of it: what the run itself capped, then one step whose every face is
      carried forty times as far (the step's displacement, advection x40:
      the plate's largest face, about 4 cells, then asks about 160, past the
      cap's 13.2 and the clamp's 14.85), read both ways, by readCarry and by
      the readback the governor hears every frame (carryHeard), a few steps
      later so the ring's copy has landed.
    */
    const ran = await s.readCarry();
    const heardRun = { ...s.carryHeard };
    lab.sheetPress(0.5, 0.5, 0.6, 1e-6); lab.sheetStep(); lab.flush();
    await lab.step(1, { ...over, advection: 40 * (over.advection ?? 1) }, true);
    const hard = await s.readCarry();
    // The most substeps that step encoded (carryPairsFor, PLAN 47p-7c-2w-d): what its plan could take, at or under the grid's own.
    const hardMost = s.substepsNow;
    // One more step hears the forced step's copy (its own lands only on the step after it).
    await new Promise((r) => setTimeout(r, 200));
    await lab.step(1, over, true);
    const heard = { ...s.carryHeard };
    const failed = names.filter((k) => lab.failed(k));
    return { ns, carries, courants, thin: s.thinGapLive, how: s.lastShareCarry, moved: moved / (N * N), failed, ran, heardRun, hard, hardMost, heard, seconds: lab.stepSeconds };
  }, { N, STEPS, names: [...PLANNED, 'carryCourant', 'splitJoin'] });
  const sorted = [...r.ns].sort((a, b) => a - b);
  const median = sorted[sorted.length >> 1], max = sorted[sorted.length - 1];
  const carries = Math.max(...r.carries);
  const cellSubs = r.ns.reduce((a, n, i) => a + n * r.carries[i], 0) / r.ns.length;
  const c = [...r.courants].sort((a, b) => a - b);
  console.log(`  ${N}², ${STEPS} steps, Classic on a thin gap: substeps median ${median}, largest ${max} (Courant median ${c[c.length >> 1].toFixed(2)}, largest ${c[c.length - 1].toFixed(2)}); carries a step ${[...new Set(r.carries)].join('/')}; the dye's shares carried ${r.how}`);
  console.log(`  carried cell-substeps a step: ${(cellSubs * N * N / 1e6).toFixed(2)} M (${cellSubs.toFixed(1)} grids)`);
  const bar = BARS[N];
  check('the plate is the one the bars were measured on (a thin gap, the dye carried as its two shares in one pass)', r.thin && r.how === 'one pass',
    `thin ${r.thin}, the shares ${r.how}`);
  /*
    A pipeline that fails to build is recorded by the cache and not printed
    (kit.ts, markFailed), and the pass that asked for it does nothing: with
    carryCourant's new binding refused, no face would be written and the
    plan would read nothing, and every line below could pass on zeros.
  */
  check('nothing went wrong on the GPU, and every kernel of the plan built', !gpuErrors.length && !r.failed.length, gpuErrors[0] ?? (r.failed.length ? `failed to build: ${r.failed.join(', ')}` : ''));
  /*
    The carries read the faces carryCourant wrote this step, not another
    buffer bound in their place: the kernels' text cannot see which buffer
    passes.ts binds. So the colour's own path, against what main's carries
    (which built every face themselves) moved it on this plate.
  */
  const known = MOVED[N];
  if (known) check(`the colour moved as the faces carry it: ${r.moved.toPrecision(5)} a cell, main's ${known} (within ${MOVED_TOL * 100}%)`, Math.abs(r.moved / known - 1) <= MOVED_TOL,
    'a carry reading another buffer, last step\'s faces or zeros moves it otherwise');
  else console.log(`  the colour moved ${r.moved.toPrecision(5)} a cell (no known answer at ${N}²)`);
  /*
    The cap's counts (PLAN 53-2): carryPlan adds one to `capped` for each
    step whose fastest face asks more substeps than the grid's cap and one to
    `clamped` for each that asks more than the flux step's clamp can carry
    in them; the governor steps the grid down on the first and a check fails
    on the second. On the measured plate (largest face about 4 cells a step)
    neither may move: a carry capped or clamped there is colour left behind
    on a plate that asks no more than a press at 256². Then the known
    answer: the one forced step must add exactly one to each, as readCarry
    reads them, and the governor's readback (carryHeard, a frame or so late)
    must have heard the same counts and a speed that is that step's Courant
    number over the grid and the step's seconds. Counts that never rise, or
    a readback that never lands, fail here.
  */
  check(`no carry was capped or clamped on the measured plate (PLAN 53-2): capped ${r.ran?.capped}, clamped ${r.ran?.clamped}`,
    r.ran && r.ran.capped === 0 && r.ran.clamped === 0 && r.heardRun.capped === 0 && r.heardRun.clamped === 0,
    'a press at 256² asks a third of the cap; any count here is the colour left behind its liquid');
  const hardUp = r.hard && r.ran ? [r.hard.capped - r.ran.capped, r.hard.clamped - r.ran.clamped] : [NaN, NaN];
  check(`a step past the cap counts once as capped and once as clamped: +${hardUp[0]}, +${hardUp[1]} at Courant ${r.hard?.courant.toFixed(1)} (cap ${CAP.toFixed(1)}, clamp ${CLAMPED.toFixed(2)})`,
    hardUp[0] === 1 && hardUp[1] === 1 && r.hard.courant > CLAMPED && r.hard.n === r.hardMost && r.hardMost >= 33 && r.hardMost <= BARS_CAP
      && r.hard.short - (r.ran?.short ?? 0) === (r.hardMost < Math.ceil(r.hard.courant / CARRY_COURANT) ? 1 : 0),
    `n ${r.hard?.n} of the ${r.hardMost} the step encoded (the grid's cap is ${BARS_CAP}); short +${r.hard && r.ran ? r.hard.short - r.ran.short : NaN}`);
  const want = r.hard ? r.hard.courant / (N * r.seconds) : NaN;
  const speedOk = !!r.hard && r.heard.capped === r.hard.capped && r.heard.clamped === r.hard.clamped && Math.abs(r.heard.speed / want - 1) < 1e-5;
  check(`the governor's readback heard the forced step: capped ${r.heard.capped}, clamped ${r.heard.clamped}, speed ${r.heard.speed.toFixed(3)} grids a second`, speedOk,
    `readCarry ${r.hard?.capped}/${r.hard?.clamped}; its Courant ${r.hard?.courant.toFixed(2)} over ${N} cells and ${r.seconds.toFixed(4)} s is ${want.toFixed(3)}`);
  if (!bar) {
    console.log(`  no bars at ${N}² (bars at ${Object.keys(BARS).join(', ')}): printed only`);
  } else {
    check(`the carries' substeps did not jump: median ${median} ≤ ${bar.medianN}, ${cellSubs.toFixed(1)} grids carried a step ≤ ${bar.grids} (the largest step ${max}, printed only)`, median >= 1 && median <= bar.medianN && cellSubs <= bar.grids,
      `bars from ${BARS_AT}; a rise is the step's cost rising`);
    check(`no carry was added to the plan: ${carries} a step ≤ ${bar.carries}`, carries <= bar.carries && carries > 0,
      carries ? 'each one costs its substeps again' : 'no carry ran in substeps: the plate is not the one measured');
  }
} finally {
  await close();
}
const failed = checks.filter((c) => !c.ok).length;
console.log(`\n${checks.length - failed}/${checks.length} checks passed`);
process.exit(failed ? 1 : 0);
