import { build } from 'esbuild';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { deflateSync, gzipSync, crc32 } from 'node:zlib';
import { openLab } from '../../scripts/lab.mjs';
const N = Number(process.env.N) || 256, GRID = 192, SECONDS = Number(process.env.SECS) || 20, W = Number(process.env.W) || 768;
const EVERY = Number(process.env.EVERY) || 5, OUT = process.env.OUT || 'scratch/aw/base', PRESS = process.env.PRESS ?? 'glass';
const LOOK = process.env.LOOK || 'classic';
const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const out = join(root, 'node_modules', '.cache', 'classichand', 'app.mjs');
mkdirSync(dirname(out), { recursive: true });
await build({
  stdin: { contents: "export { FluidSimulation } from './src/sim/fluidSimulation.ts'; export { PRESETS } from './src/presets.ts'; export { DEFAULT_SETTINGS } from './src/types.ts'; export { setShowSeed } from './src/lib/rng.ts'; export * from './src/lib/plateRock.ts'; export { kickDepth, kickPress, KICK_HOLD } from './src/lib/squish.ts'; export { thinGapViscosity } from './src/gpu/fluid/constants.ts'; export { layKick } from './src/sim/kickLay.ts'; export { GlassPress, glassDepth } from './src/lib/glassPress.ts'; export { KickRelease, PressLifts } from './src/lib/squish.ts'; export { RhythmSheet, plateRest } from './src/lib/sheet.ts';", resolveDir: root, loader: 'ts' },
  bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'warning',
});
globalThis.GPUTextureUsage ??= { COPY_SRC: 1, COPY_DST: 2, TEXTURE_BINDING: 4, STORAGE_BINDING: 8, RENDER_ATTACHMENT: 16 };
globalThis.GPUBufferUsage ??= { MAP_READ: 1, MAP_WRITE: 2, COPY_SRC: 4, COPY_DST: 8, INDEX: 16, VERTEX: 32, UNIFORM: 64, STORAGE: 128, INDIRECT: 256, QUERY_RESOLVE: 512 };
globalThis.GPUMapMode ??= { READ: 1, WRITE: 2 };
globalThis.GPUShaderStage ??= { VERTEX: 1, FRAGMENT: 2, COMPUTE: 4 };
const app = await import(pathToFileURL(out).href);
const look = app.PRESETS.find((p) => p.id === LOOK).settings;
const shipped = { ...app.DEFAULT_SETTINGS, ...look };
const glassDepthOf = (a) => app.glassDepth(a, 3);
const ROCK_REAL = app.ROCK_REAL_TO;   // lib/plateRock.ts: a real hand's lean, 0.45

/** The look's liquid laid and its step read, as the app hands them to the solver (classicdish's appLay). */
function layLook(settings) {
  app.setShowSeed(1);
  const sim = new app.FluidSimulation(GRID, 0, 0, 0.1);
  const lay = { mixes: [], water: null, oil: null };
  sim.gpu = new Proxy({ N, addMix: (x, y, r, o) => { lay.mixes.push({ x, y, r, oil: o.oil }); },
    layDye: (dye, o) => { if (dye.length !== N * N * 4) return false; lay.oil = Array.from(o); lay.water = Array.from(dye, (v, i) => v - lay.oil[i]); return true; },
    layShare: () => {} }, { get: (t, k) => t[k] });
  sim.addDensity = () => {}; sim.addOilDensity = () => {};
  sim.seedPreset(LOOK, () => 0);
  sim.gpu = null;
  let t = 0;
  for (let k = 0; k < 120; k++) { t += 1 / 60; sim.step(settings, t, () => 0); }
  const P = {};
  for (const [k, v] of Object.entries(sim.lastStep)) if (typeof v !== 'object' || Array.isArray(v)) P[k] = v;
  // The solver's step must carry the dish's curve: without it the check's rest and the solver's would both fall back to flat and pass on a dish the app does not ship (PLAN 42a-4). A probe may still change it through POVER, after this.
  if (!Number.isFinite(P.plateCurve) || P.plateCurve !== settings.plateCurve) throw new Error(`classichand: the solver's step carries Plate Shape ${P.plateCurve}, the settings ${settings.plateCurve}`);
  if (process.env.POVER) Object.assign(P, JSON.parse(process.env.POVER));   // a probe's change to the solver's step
  return { P, lay };
}

/**
 * The hand a step at a time, on node: the rock the solver takes and where a
 * kick presses, at 120 bpm (a beat every 30 steps at 60 a second), the bass
 * a kick usually reads (0.8). `press` is 'glass', 'sheet' or 'discs'.
 */
function handOf(settings, press, secs = SECONDS) {
  const R = settings.plateRock ?? 0, SQ = settings.beatSqueeze ?? 0;
  const nu = app.thinGapViscosity(settings.gapThickness);
  const kp = app.kickPress(nu, settings.frameSway ?? 0, undefined, press !== 'sheet');
  let seed = 5; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const rock = app.restingHand();
  const hand = [];
  for (let k = 0; k < secs * 60; k++) {
    let kick = null;
    if (k % 30 === 0) {
      if (R > 0) app.kickRock(rock, 0.8, 1);
      // Where the app lands it (sim/tools.ts kickCenter): the sheet anywhere in the middle half, the glass within 30 cells of 128 of the middle.
      const spread = press === 'sheet' ? 0.5 : 30 / 128;
      if (SQ > 0) kick = { x: 0.5 + (rnd() - 0.5) * spread, y: 0.5 + (rnd() - 0.5) * spread, a: app.kickDepth(SQ, 0.8, 1) * kp.share, radii: kp.radii };
    }
    app.stepRock(rock, 1 / 60);
    const [sx, sy] = app.rockSwing(rock, R, 0, 0);
    hand.push({ kick, ...app.rockStep(sx * app.HOLD_TILT, sy * app.HOLD_TILT, sx, sy, app.rockPast(R)) });
  }
  return { hand, nu, kp };
}


/** Pale cells: inside the dish, less than 0.6 of dye in all (the palest ink laid, the cyan, is 0.86). Joined into patches; each printed with what stands in it. */
// Specks (38h-16aw): a local peak of one liquid's trace, 3 to 40%, with no body of it within two cells; and the cells such traces fill.
function specks(tag,g){const N=g.m.n,o=(i,j)=>g.m.d[(Math.max(0,Math.min(N-1,i))+Math.max(0,Math.min(N-1,j))*N)*4],r=[];
for(const f of [(v)=>v,(v)=>1-v]){let k=0,area=0,sum=0;for(let j=0;j<N;j++)for(let i=0;i<N;i++){if(Math.hypot(i-N/2,j-N/2)>N*.47)continue;const c=f(o(i,j));if(c<0.0121||c>0.4)continue;let m1=0,m2=0;for(let b=-2;b<=2;b++)for(let a=-2;a<=2;a++){const v=f(o(i+a,j+b));if(v>m2)m2=v;if(Math.abs(a)<2&&Math.abs(b)<2&&v>m1)m1=v;}if(m2>=0.45)continue;sum+=c;if(c>0.03){area++;if(c>=m1)k++;}}r.push(k,area,+sum.toFixed(1));}
let oil=0,big=0;for(let k=0;k<g.m.d.length;k+=4){oil+=g.m.d[k];if(g.m.d[k]>=0.5)big++;}
console.log(`${tag}: SPECKS oil in water ${r[0]} (${r[1]} cells, ${r[2]} of oil), water in oil ${r[3]} (${r[4]} cells, ${r[5]}); oil ${oil.toFixed(0)}, cells over half ${big}`);}
function pale(tag,g){const M=g.m.n,D=(i,j)=>{const k=(i+j*M)*4;return g.d.d[k]+g.d.d[k+1]+g.d.d[k+2];};const flag=new Uint8Array(M*M);
for(let j=9;j<M-9;j++)for(let i=9;i<M-9;i++){if(Math.hypot((i+.5)/M-.5,(j+.5)/M-.5)>.46)continue;if(D(i,j)<.6)flag[i+j*M]=1;}
const seen=new Uint8Array(M*M),ps=[];for(let k=0;k<M*M;k++)if(flag[k]&&!seen[k]){const st=[k],c=[];seen[k]=1;while(st.length){const q=st.pop();c.push(q);for(const o of[1,-1,M,-M,M+1,M-1,-M+1,-M-1]){const z=q+o;if(flag[z]&&!seen[z]){seen[z]=1;st.push(z);}}}ps.push(c);}
ps.sort((a,b)=>b.length-a.length);const mean=(c,a,ch)=>c.reduce((s,k)=>s+a[k*4+ch],0)/c.length;
console.log(`${tag}: pale cells ${flag.reduce((a,b)=>a+b,0)}, patches of 3+ cells ${ps.filter((c)=>c.length>2).length}`);
for(const c of ps.slice(0,6)){const x=c.reduce((s,k)=>s+k%M,0)/c.length,y=c.reduce((s,k)=>s+Math.floor(k/M),0)/c.length;console.log(`   (${x.toFixed(0)},${y.toFixed(0)}) ${c.length} cells oil ${mean(c,g.m.d,0).toFixed(2)} dye ${[0,1,2].map((q)=>mean(c,g.d.d,q).toFixed(2))} oilDye ${[0,1,2].map((q)=>mean(c,g.o.d,q).toFixed(2))}`);}}
function png(px,w,h){const raw=Buffer.alloc(h*(w*3+1));for(let y=0;y<h;y++)for(let x=0;x<w;x++)for(let c=0;c<3;c++)raw[y*(w*3+1)+1+x*3+c]=px[(y*w+x)*4+c];
const ch=(t,d)=>{const b=Buffer.alloc(12+d.length);b.writeUInt32BE(d.length,0);b.write(t,4,'latin1');d.copy(b,8);b.writeUInt32BE(crc32(b.subarray(4,8+d.length)),8+d.length);return b;};
const ih=Buffer.alloc(13);ih.writeUInt32BE(w,0);ih.writeUInt32BE(h,4);ih[8]=8;ih[9]=2;
return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),ch('IHDR',ih),ch('IDAT',deflateSync(raw,{level:3})),ch('IEND',Buffer.alloc(0))]);}
const settings={...shipped,...(process.env.SOVER?JSON.parse(process.env.SOVER):{})};
const { P, lay } = layLook(settings);
if(process.env.PRINTP) console.log(JSON.stringify(P));
const { hand } = handOf(settings, PRESS==='none'?'glass':PRESS);
mkdirSync(OUT,{recursive:true});
const { page, close } = await openLab();
try {
  await page.evaluate(async ({ N, P, lay }) => {
    await lab.create(N, N); await lab.step(1, { ...P, dt: 1e-6 });
    const sv = lab.solver(); for (const m of lay.mixes) sv.addMix(m.x, m.y, m.r, { oil: m.oil });
    lab.addDye(lay.water); lab.addOilDye(lay.oil); lab.flush();
  }, { N, P, lay });
  const q16=(a)=>gzipSync(Buffer.from(Uint16Array.from(a,(v)=>Math.max(0,Math.min(65535,Math.round((v+1)/9*65535)))).buffer));
  const grab=async(tag)=>{
    const g=await page.evaluate(async({W,s,cam})=>{const px=Array.from(await lab.render(W,s,cam));
      const m=await lab.chemistry('mix');const d=await lab.field('dye');const o=await lab.field('oilDye');const v=await lab.field('vel');
      const f=(x)=>({n:x.n??x.N??null,d:Array.from(x.data??x)});return{px,m:f(m),d:f(d),o:f(o),v:f(v)};},{W,s:settings,cam:{zoom:1,macroAmount:0}});
    writeFileSync(join(OUT,tag+'.png'),png(g.px,W,W));
    for(const k of ['m','d','o'])writeFileSync(join(OUT,`${tag}-${k}.gz`),q16(g[k].d));
    pale(tag,g); specks(tag,g);
  };
  await grab('t00');
  const t0=Date.now();
  for(let sec=0;sec<SECONDS;sec++){
    await page.evaluate(async({P,hand,press})=>{for(const h of hand){if(h.kick&&press==='glass')lab.glassPress(h.kick.x,h.kick.y,h.kick.a,h.kick.radii);
      lab.sheetStep(1/60,P.gapSpring,P.plateCurve);lab.glassStep(1/60,P.gapSpring,P.plateCurve);lab.flush();
      await lab.step(1,{...P,rockX:h.rockX,rockY:h.rockY,rockGain:h.rockGain},true);}},{P,hand:hand.slice(sec*60,sec*60+60),press:PRESS});
    if((sec+1)%EVERY===0){await grab('t'+String(sec+1).padStart(2,'0'));console.log(((Date.now()-t0)/1000).toFixed(0)+' s wall');}
  }
} finally { await close(); }
