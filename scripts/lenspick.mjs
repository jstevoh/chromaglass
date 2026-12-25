/**
 * A projector lens picked at a bad moment (PLAN 14r-13): `npm run lenspick`.
 *
 * The owner, at a show rig with the projector up: changing the lens "blanks
 * the projector maybe, and then takes a while for it to come back". Once the
 * show has finished preparing, no Lens Type builds a shader, resizes a
 * picture or stalls (`npm run lenstypes`, and a timed run of all nine on the
 * app's page). What was left is the one thing a projector lens needs that it
 * does not own: the display drawn into the half-float picture the lens pass
 * reads (`display rgba16float flipped`). The plate asked whether the lens's
 * own pass was built and never whether that display was, and two things
 * followed, both measured here on unchanged code before the guard went in:
 *
 *   - picked while the app still builds shaders behind the show, with the
 *     lens's pass built and the display not, the display was compiled on the
 *     frame: 7.4 to 7.5 s with no new picture on software WebGPU;
 *   - with that display's build refused, the plate drew nothing into the
 *     lens's picture and ran the lens over it: a black frame, mean 0.00,
 *     under every projector lens, while Classic drew at 251.94.
 *
 * The plate now asks for both at the head of the frame and draws through
 * Classic until both are there (src/gpu/plate.ts, `projSceneFor`). This holds
 * it to that, on software WebGPU, in a page of its own: the lens check's
 * shots would build these pipelines before the question could be asked.
 * About a minute.
 *
 *  (a) Control, as it was: while the show prepares, a lens whose own pass is
 *      not built draws Classic's picture and builds nothing.
 *  (b) While the show prepares, a lens whose pass is built and whose display
 *      is not builds nothing on the frame and draws Classic's picture.
 *  (c) Control: the lens is not simply off. With the display built, the lens
 *      draws while the show prepares, and its picture is not Classic's.
 *  (d) With the display's build refused, the lens draws Classic's lit picture
 *      and not a black one. Control: Classic itself is untouched by it.
 *  (e) The refusal cleared, the lens's picture is back.
 *
 * The camera is left off on purpose. With the camera up the plate's lens is the
 * camera's, not the projector's (plateUniforms: the active lens is the
 * camera's when the camera is on), so the projector lens's own pass does not
 * run and there is nothing of it to pick: a line for it here measured 0.00 of
 * a level from Classic with and without the guard, which is a line that
 * measures nothing.
 */
import { openLab } from './lab.mjs';

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push(!!ok);
  console.log(`${ok ? ' ok ' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};

// The lens check's plate (scripts/lenstypes.mjs): every grain, edge and lamp
// effect off and a slide as the picture, so a frame is the slide through the
// lens and nothing else, and two frames of one lens are the same bytes.
const NEUTRAL = { saturationBoost: 1, granulation: 0, boundaryContrast: 0, edgeRelief: 0, beads: 0, lacing: 0, cells: 0, glossiness: 0,
  microDroplets: 0, thinFilm: 0, lampWarmth: 0, dishVignette: 0, lampHotspot: 0, lampGround: 1 };
// The display the lens pass reads, as the cache names it: lean or whole, with
// or without the camera's second target, every variant carries these words.
const SCENE = 'display rgba16float flipped';

const lab = await openLab({ entry: 'scripts/lenspick-entry.ts' });
let r;
try {
  r = await lab.page.evaluate(async ([N, SCENE]) => {
    const { PipelineCache, PlateProjectorLens } = window.lensPick;
    const S = 256;
    // White with a grey square: a lens that bends or splits the light moves
    // the square's edges, so its picture differs from Classic's by bytes.
    const film = new OffscreenCanvas(S, S);
    { const g = film.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, S, S); g.fillStyle = 'rgb(80,80,80)'; g.fillRect(S * 0.4, S * 0.4, S * 0.2, S * 0.2); }
    await lab.create(128); lab.flush(); await lab.step(1);
    const device = lab.solver()['device'];
    const ledger = PipelineCache.ledger();
    const errors = [];
    device.addEventListener('uncapturederror', (e) => errors.push(String(e.error?.message ?? e)));
    const shot = async (cam) => {
      const from = ledger.onFrame.length, t0 = performance.now();
      const px = new Uint8Array(await lab.render(S, { ...N, filmMix: 1, markMix: 0 }, { film, ...cam }));
      let sum = 0, lit = 0;
      for (let i = 0; i < px.length; i += 4) { const y = 0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2]; sum += y; if (y > 8) lit++; }
      return { px, ms: Math.round(performance.now() - t0), mean: sum / (px.length / 4), lit: lit / (px.length / 4), built: ledger.onFrame.slice(from).map((e) => e.name), display: lab.lastDisplay() };
    };
    // How far two frames are apart: the mean difference of a byte.
    const apart = (a, b) => { let d = 0; for (let i = 0; i < a.px.length; i++) d += Math.abs(a.px[i] - b.px[i]); return d / a.px.length; };
    const CLASSIC = { projectorLens: 'classic', cameraLens: 'classic' }, PRISM = { projectorLens: 'prism', cameraLens: 'classic' };
    const out = {};
    const say = (k, s, ref) => { out[k] = { ms: s.ms, mean: s.mean, lit: s.lit, built: s.built, display: s.display, fromClassic: apart(s, classic), ...(ref ? { fromLens: apart(s, ref) } : {}) }; };

    // The lab has no prepare, so the first frame builds Classic's pipelines;
    // the second is the picture every line below is held against.
    await shot(CLASSIC);
    const classic = await shot(CLASSIC);
    say('classic', classic);
    out.sceneBuiltAtStart = [...ledger.onFrame].some((e) => e.name.includes(SCENE));

    PipelineCache.setBehind(device, true);
    say('noPass', await shot(PRISM));
    for (const p of PlateProjectorLens.prepare(PipelineCache.for(device, 'plate'), device, 'rgba8unorm', 'rgba16float')) await p.build();
    say('noScene', await shot(PRISM));
    PipelineCache.setBehind(device, false);

    // The show prepared: the lens builds what it lacks, as it always has, and draws.
    const lens = await shot(PRISM);
    say('lens', lens);
    PipelineCache.setBehind(device, true);
    say('lensBehind', await shot(PRISM), lens);
    PipelineCache.setBehind(device, false);

    PipelineCache.failPipeline(SCENE);
    say('refused', await shot(PRISM), lens);
    say('classicRefused', await shot(CLASSIC));
    PipelineCache.resetFailures();
    say('cleared', await shot(PRISM), lens);

    await device.queue.onSubmittedWorkDone();
    out.errors = errors;
    return out;
  }, [NEUTRAL, SCENE]);
} finally { await lab.close(); }

const f = (v) => v.toFixed(2);
const names = (s) => s.built.join(', ') || 'nothing';
// Two frames of one lens are the same bytes here; half a level is far inside
// the 19 levels the prism's picture stands from Classic's.
const SAME = 0.5, OTHER = 5;
const isClassic = (s) => s.fromClassic < SAME && s.lit > 0.99;

check('the page draws without a validation error', r.errors.length === 0, r.errors.join(' | ').slice(0, 300));
check('the display the lens reads is not built before the lens is asked for', !r.sceneBuiltAtStart && r.classic.lit > 0.99,
  `Classic drew with ${r.classic.display}, mean ${f(r.classic.mean)}`);
check('(a) while the show prepares, a lens whose own pass is not built draws Classic and builds nothing', isClassic(r.noPass) && r.noPass.built.length === 0,
  `${f(r.noPass.fromClassic)} of a level from Classic; built ${names(r.noPass)}`);
check('(b) while the show prepares, a lens whose display is not built builds nothing on the frame and draws Classic', isClassic(r.noScene) && r.noScene.built.length === 0,
  `built on the frame: ${names(r.noScene)}, ${r.noScene.ms} ms; mean ${f(r.noScene.mean)}, ${f(r.noScene.fromClassic)} of a level from Classic`);
check('(c) the show prepared, the lens draws, and its picture is not Classic\'s', r.lens.fromClassic > OTHER && r.lens.lit > 0.99 && r.lens.built.some((n) => n.includes(SCENE)),
  `mean ${f(r.lens.mean)}, ${f(r.lens.fromClassic)} levels from Classic; built ${names(r.lens)}`);
check('(c) with its display built, the lens draws while the show prepares, and builds nothing', r.lensBehind.fromLens < SAME && r.lensBehind.built.length === 0 && r.lensBehind.display.includes(SCENE),
  `${f(r.lensBehind.fromLens)} of a level from the lens's picture, drawn with ${r.lensBehind.display}`);
check('(d) with the display\'s build refused, the lens draws Classic\'s lit picture, not a black one', isClassic(r.refused) && r.refused.built.length === 0,
  `mean ${f(r.refused.mean)}, ${(100 * r.refused.lit).toFixed(1)}% of the frame lit, ${f(r.refused.fromClassic)} of a level from Classic`);
check('(d) Classic itself is untouched by the refusal', isClassic(r.classicRefused), `mean ${f(r.classicRefused.mean)}`);
check('(e) the refusal cleared, the lens\'s picture is back', r.cleared.fromLens < SAME && r.cleared.fromClassic > OTHER,
  `mean ${f(r.cleared.mean)}, ${f(r.cleared.fromLens)} of a level from the lens's picture`);
const passed = checks.filter(Boolean).length;
console.log(`\n${passed}/${checks.length} lens pick checks passed`);
process.exit(passed === checks.length ? 0 : 1);
