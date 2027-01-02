#!/usr/bin/env node
/**
 * A foam that lasts a song and pops on the drum (PLAN 47z-7b; `npm run foamlife`,
 * node, a few seconds).
 *
 * What was reported. The owner calls our foam "sad illustrated". The films that
 * cling, drain and burst were built (47z-6, 47z-7) and no look used them, and
 * filmed on a Mac with a song (2027-01-02) neither foam was a foam for long:
 * Foam Cells went from 17 closed cells to 6 in 39 seconds and Foam Light from 14
 * to 1. One thing at a time was taken off, and it was the stirring stick. A foam
 * that is stirred is sheared, and films that are sheared meet cells they were
 * not laid against and give. Foam Cells was made without a stir (47z-9 took the
 * snare's out because it "set them swimming"), and two passes over every look
 * had put one back: Turbulence's default, for a look that leaves it out, and the
 * sound's mids on it (57-2). With both gone and every other hand of the music's
 * left alone, 18 cells were 17 at 39 seconds. On the lab (foamlight's E, six
 * seconds, the cords at full depth) the shipped foam kept 6 cells of 19; with
 * the stick still and the mids' cord left on, which from a dial at 0 is a
 * sixth of the stir, it kept all 19. So the stick is what this refuses, and
 * the cord every look owes (`npm run musicstir`) stays.
 *
 * So this asks of the looks as they ship, every pass laid, not as their module
 * writes them (foamlight's B reads the module, which is how it stayed green):
 *
 *   A. No stick turns in a foam: no stir at rest, no turning dish, and on the
 *      music no more than the mids' cord a still look is given.
 *   B. Its films cling and burst, and bursting rides a drum, so a cell is lost
 *      on the beat. No other look has either dial up until somebody has filmed it.
 *   C. The foam lasts a song. Each film's life is played from the solver's own
 *      numbers (Reynolds' drainage, the settling of a film that sticks, the
 *      chance of a hole), for the cells' real sizes, two kicks a second: in the
 *      first minute hardly a film is lost, in four minutes some are and most
 *      stand, and bursts come with the drum far more than by chance.
 *   D. In silence it stands: ten minutes and nine films in ten are there.
 *
 * C is asked of two foams that must fail it, one that never bursts and one whose
 * films are gone in a minute, so the line can tell.
 *
 * What it cannot see: films broken by being moved (foamlight's E steps the real
 * solver with the look's cords), the borders a hole stops at, and how a burst
 * looks, which is a film's to say.
 */
import { DEFAULT_SETTINGS } from '../src/types.ts';
import { PRESETS } from '../src/presets.ts';
import { foamSeeds } from '../src/lib/oilLay.ts';
import { makeRng } from '../src/lib/rng.ts';
import { isStirCord, stirCordDepth } from '../src/lib/stir.ts';
import { DISH_METRES } from '../src/lib/turntable.ts';

// The solver's modules name WebGPU's flags as they load, and node has none.
globalThis.GPUTextureUsage ??= { COPY_SRC: 1, COPY_DST: 2, TEXTURE_BINDING: 4, STORAGE_BINDING: 8, RENDER_ATTACHMENT: 16 };
globalThis.GPUBufferUsage ??= {}; globalThis.GPUShaderStage ??= {}; globalThis.GPUMapMode ??= {};
const { LIQUID_DENSITY, OIL_TENSION_SIGMA, REST_GAP_METRES, THIN_GAP_THICKNESS, thinGapViscosity } = await import('../src/gpu/fluid/constants.ts');
const { FILM_DRAIN_FACTOR } = await import('../src/gpu/fluid/filmDrain.ts');
const { filmPopMobility } = await import('../src/gpu/fluid/filmPop.ts');
const { POP_BARRIER, POP_FLOOR_U, POP_HOLES, POP_THIN, STICK_FILM_U } = await import('../src/gpu/wgsl/fluid/filmPop.ts');

let failed = 0;
const check = (name, ok, detail = '') => {
  if (!ok) failed++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? `  (${detail})` : ''}`);
};

const FOAMS = ['foam-cells', 'foam-light'];
const shipped = (id) => ({ ...DEFAULT_SETTINGS, ...PRESETS.find((p) => p.id === id).settings });

/** The app's grid, and a beat of two a second with the kick's gate open a tenth of it. */
const N = 384, BEAT = 0.5, OPEN = 0.1, DT = 1 / 20;

/**
 * The seconds each film of a foam lasts, and whether it burst with the drum. The
 * films are the pairs of neighbours the lay makes (foamSeeds), each with the two
 * cells' sizes; the laws are filmDrainStep's (wgsl/fluid/filmDrain.ts) written
 * out here, on its own constants, so a constant that moves moves this.
 */
function lives(s, kick, seconds, drums) {
  const seeds = foamSeeds(makeRng(7, 'foam lay').float, 2, N).filter((q) => Math.hypot(q.x - 0.5, q.y - 0.5) < 0.5);
  const near = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const films = [];
  for (let i = 0; i < seeds.length; i++) {
    // A cell's own radius is half the way to its nearest few neighbours, which is what the solver measures across it.
    const far = (q) => { const d = seeds.filter((o) => o !== q).map((o) => near(q, o)).sort((a, b) => a - b).slice(0, 5); return 0.5 * d.reduce((a, b) => a + b, 0) / d.length * DISH_METRES; };
    for (let j = i + 1; j < seeds.length; j++) if (near(seeds[i], seeds[j]) < seeds[i].r + seeds[j].r) films.push((2 * far(seeds[i]) * far(seeds[j])) / (far(seeds[i]) + far(seeds[j])));
  }
  const mu = LIQUID_DENSITY * thinGapViscosity(s.gapThickness ?? THIN_GAP_THICKNESS);
  const rng = makeRng(11, 'foam holes').float, dx = DISH_METRES / N;
  const out = films.map((R) => {
    const slow = FILM_DRAIN_FACTOR * s.filmHold * mu * R * R / (REST_GAP_METRES * s.oilTension * OIL_TENSION_SIGMA);
    const cells = 3 * R / dx;   // the film's length, one cell's radius, by the three water cells across it
    let u = 0;
    for (let t = 0; t < seconds; t += DT) {
      const since = drums ? t % BEAT : Infinity;
      const gate = since < OPEN ? 1 : Math.exp(-(since - OPEN) / Math.max(1e-3, kick?.release ?? 1e-3));
      const pop = Math.min(1, s.filmPop + (kick?.depth ?? 0) * (drums ? gate : 0));
      const wind = DT * filmPopMobility(pop) / slow;
      if (u >= 0.92) return { t, on: since < 0.2 };
      if (pop > 0 && u >= POP_FLOOR_U) {
        const hole = Math.min(1, POP_HOLES * POP_THIN * dx * R * R * wind * Math.exp(-POP_BARRIER * (1 / u - 1)));
        if (rng() < 1 - (1 - hole) ** cells) return { t, on: since < 0.2 };
      }
      const held = Math.max(0, 1 - s.filmStick * u / STICK_FILM_U);
      u += wind * (pop > 0 ? held * POP_THIN * (1 - u) ** 3 : held);
    }
    return { t: Infinity, on: false };
  });
  const gone = (t) => out.filter((f) => f.t < t).length / out.length;
  const burst = out.filter((f) => f.t < Infinity);
  return { n: out.length, gone, onBeat: burst.length ? burst.filter((f) => f.on).length / burst.length : 0 };
}

/** What C asks: the first minute nearly whole, a twentieth to a third gone in a four-minute song, and the drum's 0.2 s of each half second (two fifths of the time) holding three in five of the bursts. */
const lasts = (r) => r.gone(60) <= 0.03 && r.gone(240) >= 0.05 && r.gone(240) <= 0.35 && r.onBeat >= 0.6;
const say = (r) => `${r.n} films; gone at 1, 2, 4 minutes: ${[60, 120, 240].map((t) => (100 * r.gone(t)).toFixed(0) + '%').join(', ')}; ${(100 * r.onBeat).toFixed(0)}% of them with the kick`;
const pct = (x) => `${(100 * x).toFixed(0)}%`;

for (const id of FOAMS) {
  const s = shipped(id), cords = s.sceneMappings ?? [];
  const stirs = cords.filter((c) => c.setting === 'turbulenceScale' || c.setting === 'rotationSpeed');
  const most = stirCordDepth(0, s.audioImpact);
  check(`A. no stick turns in ${id}`, s.turbulenceScale === 0 && s.rotationSpeed === 0 && stirs.every((c) => isStirCord(c) && c.depth <= most),
    `Turbulence ${s.turbulenceScale}, Rotation ${s.rotationSpeed}, ${stirs.length ? stirs.map((c) => `${c.feature} on ${c.setting} ${c.depth}`).join(', ') : 'no cord on either'}, ${most} allowed`);
  const kick = cords.find((c) => c.setting === 'filmPop' && c.source === 'hits' && c.depth > 0);
  check(`B. ${id}'s films cling and burst, and burst on a drum`, s.filmHold > 0 && s.filmStick > 0 && s.filmPop > 0 && !!kick,
    `Film Hold ${s.filmHold}, Sticky Films ${s.filmStick}, Film Popping ${s.filmPop}, ${kick ? `${kick.feature} on it ${kick.depth}` : 'no drum on it'}`);
  const song = lives(s, kick, 240, true);
  check(`C. ${id} lasts a song, and loses a cell on the beat now and then`, lasts(song), say(song));
  const quiet = lives(s, kick, 600, false);
  check(`D. ${id} stands in silence for ten minutes`, quiet.gone(600) <= 0.1, `${pct(quiet.gone(600))} of its films gone`);
}
{
  const s = { ...shipped('foam-cells'), filmStick: 0.5 };
  const never = lives({ ...s, filmPop: 0 }, null, 240, true), soon = lives({ ...s, filmPop: 0.5 }, { depth: 0.35, release: 0.12 }, 240, true);
  check('C can tell: a foam that never bursts and one gone in a minute both fail it', !lasts(never) && !lasts(soon), `never: ${say(never)}. Soon: ${say(soon)}`);
}
const others = PRESETS.filter((p) => !FOAMS.includes(p.id) && ((p.settings.filmStick ?? 0) > 0 || (p.settings.filmPop ?? 0) > 0 || (p.settings.sceneMappings ?? []).some((c) => c.setting === 'filmStick' || c.setting === 'filmPop')));
check(`B. no other look of the ${PRESETS.length} has either dial up`, others.length === 0, others.map((p) => p.id).join(', '));

console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exit(failed ? 1 : 0);
