// Rewrites the worktree's separation step for one trial: node scratch/variant.mjs <name>   (git checkout -- src puts it back)
// mob: const | min | min2 | prod    well: quart | obst (in .g) | obstB (in both)    A: obstacle strength over W
import { readFileSync, writeFileSync } from 'node:fs';
const V = {
  main: {}, min: { mob: 'min' }, min2: { mob: 'min2' },
  obst: { mob: 'min', well: 'obst' }, obst2: { mob: 'min2', well: 'obst' }, obstB: { mob: 'min', well: 'obstB' },
  obstF: { mob: 'minF', well: 'obst' }, low: { mob: 'min', well: 'low' }, lowF: { mob: 'minF', well: 'low' }, lowB: { mob: 'minF', well: 'lowB' }, minF: { mob: 'minF' },
  obstH: { mob: 'min', well: 'obst', A: 0.72 }, obstBH: { mob: 'min', well: 'obstB', A: 0.72 },
};
const v = V[process.argv[2]]; if (!v) throw new Error('variant?');
const P = 'src/gpu/wgsl/fluid/labyrinth.ts'; let s = readFileSync(P, 'utf8');
const rep = (a, b) => { if (s.split(a).length !== 2) throw new Error('not once: ' + a); s = s.replace(a, () => b); };
if (v.mob) {
  rep('return aside(p, q, n) * (uu(q, n) - uu(p, n));', 'return mob(textureLoad(src, p, 0).r, textureLoad(src, clampP(q, n), 0).r) * aside(p, q, n) * (uu(q, n) - uu(p, n));');
  rep('if (st > 0.0 || S.thinGap > 0.5) {', 'if (st >= 0.0) {');
  const m = { min: 'return m;', minF: 'return min(1.0, 2.0 * m);', min2: 'return m * m;' }[v.mob];
  const fn = `fn mob(cp0: f32, cq0: f32) -> f32 { let cp = clamp(cp0, 0.0, 1.0); let cq = clamp(cq0, 0.0, 1.0); let m = 4.0 * min(cp * (1.0 - cp), cq * (1.0 - cq)); ${m} }`;
  rep('// The flux from q into p, less where', fn + '\n// The flux from q into p, less where');
  rep('fn mob(cp: f32, cq: f32) -> f32 { return 4.0 * min(cp * (1.0 - cp), cq * (1.0 - cq)); }', fn);
}
if (v.well) {
  const low = v.well.startsWith('low');   // the obstacle on the oil's side only, its barrier the quartic's own height (A = W/2)
  const o = low ? 'let obst = select(local, 0.5 * well * (0.5 - c) - lap, c < 0.5);' : `let obst = ${(v.A ?? 0.3603).toFixed(4)} * well * (0.5 - c) - lap;`;
  rep('let outVal = vec4f(local + repel, local, 0.0, 0.0);', `${o}\n  let outVal = vec4f(${v.well.endsWith('B') ? 'obst' : 'local'} + repel, obst, 0.0, 0.0);`);
}
writeFileSync(P, s); console.log('variant', process.argv[2]);
