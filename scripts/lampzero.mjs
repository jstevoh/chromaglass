#!/usr/bin/env node
/**
 * Lamp Ground 0 is the plate before the lamp (PLAN.md 18b).
 *
 *   npm run lampzero     (the lab on the CPU rasteriser; CI runs it as Measure's `lab` part)
 *
 * The lamp's first claim: at 0 the picture is the plate as it was before
 * the lamp, byte for byte, every look. Asked through the real plate shader
 * against a second lab built from today's plate.ts with the lamp's lines
 * taken out (lampcontrol.mjs: loud if one is not where it was), on a plate
 * of five pools and a two-dye overlap, a back plate drawn where a look has
 * one. And the looks that ship on the lamp (PLAN 18b-1, `npm run lampjudge`)
 * draw on it: as shipped each differs from itself at 0 by more than the
 * ground not reaching it, and none is black. The lamp's physics (a clear
 * pool, Beer and Lambert, a gel, two plates, the fade, the photograph) are
 * `npm run lamp`, on whatever GPU runs it.
 *
 * Two lines hold the measurement itself. Both labs drew on the CPU
 * rasteriser, read back from the adapter rather than trusted from the
 * flags: on a Mac the lab asks Chromium for SwiftShader's adapter, and one
 * that answered with Metal would make this the old check, with its old
 * flip. And the control's bundle is another program from the plain lab's:
 * the control's edits throw when a line has moved, but a plugin whose
 * filter matched no file (plate.ts renamed) would edit nothing, and two
 * plain labs agree byte for byte on any GPU.
 *
 * Why this one runs on the CPU rasteriser and not the Mac's GPU, where it
 * was until 2026-10-11: it compares two compiled programs, and a GPU's
 * shader compiler may round them differently where their text is the same.
 * On the owner's M4 the check read "different: fillmore-1969 2" on main at
 * b2ca7d7: one pixel of one look, 2 levels of blue, the same on every run,
 * and gone when the back plate or its grade was turned off (node
 * scripts/lampwhere.mjs). In the plain lab the lamp's back-plate branch
 * keeps extra uses of the back plate's values alive (reliefOf reads the
 * decoded tint, lit1 reads the front's colour and the mixer's level); in
 * the before-lamp lab those uses are dead code, and Metal fuses the same
 * multiply-adds on the painted path into single-use FMAs it would not fuse
 * with a second use. One ulp of difference crossed a threshold in the grain
 * at that pixel. The same tree read none different on software WebGPU here
 * and on the GitHub runner's Mac, and #353's shader change moved main's
 * compiled code so the M4 read none different again: the check was asking
 * the compiler, not the shader, and would have flipped again on some later
 * tree. SwiftShader has drawn the two labs the same, byte for byte, on
 * every tree this line has run on since 2026-10-04, and as a conformance
 * rasteriser it keeps the shader's operations as written rather than fusing
 * them by use count (inferred from its design and from every run so far;
 * this line is what would say otherwise). So two programs with the same
 * painted path compute the same bytes there, which is the claim.
 */
import { openLab } from './lab.mjs';
import { BEFORE_LAMP, POOLS, lampControlBuilds } from './lampcontrol.mjs';

// The control first, built and thrown away: a lamp line that moved is said in a second, not after the
// plain lab has drawn every look (seven minutes of it, until 2026-12-26). Nothing is judged here.
await lampControlBuilds();

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

const S = 192;

/**
 * Who drew, and every look on the pools plate, at its own settings with Lamp
 * Ground 0: [id, its own Lamp Ground, pixels at 0, pixels as shipped (only
 * when that is not 0), the pair with the moiré sheets lifted (only under them)].
 *
 * Reported (53-16g): the check never reached its first line in a cloud
 * session. Four to six minutes in, Playwright said "Execution context was
 * destroyed" and the page was taken for lost. It was not: asked over the
 * browser's own protocol, the page was alive with its state whole, and the
 * answer had been "Object is too large to be returned by value". One
 * evaluate drew every look and handed all the pictures back together as
 * arrays of numbers, and the protocol refuses an answer somewhere between
 * eight and ten million of them (measured: 8 pictures of 512 x 512 come back
 * in 2 s, 10 are refused; here it is 66 looks at 147,456 numbers a
 * picture, and more than one picture for a look on the lamp). It grew past
 * the limit as looks were added, so it worked when it was written.
 *
 * So the pixels cross as base64, one string a picture, and one look to an
 * evaluate: the most that is ever in one answer is four pictures, whatever
 * the number of looks. The plate is made once, before the first look, and
 * the looks are drawn on it in the same order as before, so the bytes asked
 * about are the same ones.
 *
 * A look whose only light is its own clear film (Dark Field with Clear Film up: Galaxy, 59-60) is
 * drawn last, on the same pools with that film laid on them. Dark Field moves the lamp out of the
 * lens, so flat dye alone sends nothing to it: on the pools Galaxy drew 0 of 765, and so did
 * Classic with Dark Field turned on, while Galaxy with it off drew 512. The app is never in that
 * state, because the film is laid with the look. With it the look draws 83 on its own lamp and 20
 * at Lamp Ground 0. The film goes on after every other look, so their plate is the one they had.
 *
 * That a look needs its film is asked, not assumed: it is drawn on the pools first, and one with light
 * of its own there (5 or more, the bar the black line below uses) stops the run, because a lamp fault
 * that put its dye out could then hide behind the film. The film has to have its arms too: laid flat
 * it spans 0.468 to 0.474 and Galaxy is black on it, with its arms 0.060 to 1.092.
 *
 * A look lit from the sides of the dish (Edge Lamps up: Edge Light, 62-4) is the same case with
 * another cause. Level liquid sends a side lamp's light past the lens, so on flat dye it is black by
 * its own physics: 0 of 765. It is drawn on the pools with what it shows, a few drops of oil and some
 * bubbles, after the looks that stand on the pools alone, and the same question is asked of it first.
 *
 * A look lit by the chemical clock's own light (Clock Glow up: Night Rings, 62-5) is the third. The lamp
 * is out and only the activator in the gel shines, so a dish nobody has touched is black by its own
 * chemistry, whatever dye is in it: 0 of 765 on the pools. It is drawn on the pools with what it shows,
 * three touches of activator, and the same question is asked of it first. But Clock Glow at 1 multiplies
 * all the lamp drew by 0, so that picture would be the same in both labs whatever the lamp's code did:
 * it is drawn once more with Clock Glow at 0, the gel under the lamp, and that pair is held to the same
 * two things, equal to the byte and not black.
 */
const litByFilm = (s) => (s.darkField ?? 0) > 0 && (s.clearFilm ?? 0) > 0;
const litByRims = (s) => (s.edgeLamp ?? 0) > 0;
const litByClock = (s) => (s.clockGlow ?? 0) > 0;
/** Touches of activator for it, in the frame's middle two thirds: x, y and radius, of the dish. */
const TOUCHES = [[0.34, 0.4, 0.08], [0.66, 0.58, 0.08], [0.5, 0.68, 0.08]];
/** Drops of oil and bubbles for it, in the frame's middle two thirds: x, y and radius, of the dish. */
const RIMS = { oil: [[0.38, 0.6, 0.06], [0.62, 0.56, 0.07], [0.5, 0.36, 0.05]], air: [[0.3, 0.42, 0.024], [0.5, 0.5, 0.02], [0.66, 0.4, 0.026], [0.44, 0.7, 0.018], [0.7, 0.68, 0.022]] };
const everyLook = async (lab) => {
  const pools = (film, rims = null, touches = null) => lab.page.evaluate(async ([pools, film, rims, touches]) => {
    await lab.create(128);
    for (const p of pools) lab.dye(...p);
    lab.flush(); await lab.step(2, film);
    if (rims) {
      for (const [x, y, r] of rims.oil) lab.solver().addMix(x, y, r, { oil: 1 });
      lab.solver().setBubbles(new Float32Array(rims.air.flatMap((b) => [...b, 1])), rims.air.length, new Float32Array(rims.air.length * 4));
      lab.flush(); await lab.step(2, { oilTension: 0.9 });
    }
    if (touches) {
      for (const [x, y, r] of touches) lab.solver().addRxn(x, y, r, { bz: 0.9 });
      lab.flush(); await lab.step(2, { bzReaction: 0.78 });
    }
    return lab.lookIds().map((id) => [id, lab.look(id).settings]);
  }, [POOLS, film, rims, touches]);
  const all = await pools({});
  const own = (s) => litByFilm(s) || litByRims(s) || litByClock(s);
  const ids = [...all.filter(([, s]) => !own(s)), ...all.filter(([, s]) => own(s))];
  for (const [id] of ids.filter(([, s]) => own(s))) {
    const lit = await lab.page.evaluate(async ([id, S]) => {
      const s = lab.look(id).settings, pics = [await lab.render(S, s), await lab.render(S, { ...s, lampGround: 0 })];
      return Math.max(...pics.map((px) => px.reduce((t, v, k) => (k % 4 < 3 ? t + v : t), 0) / (px.length / 4)));
    }, [id, S]);
    if (lit >= 5) throw new Error(`${id}: lit ${lit.toFixed(1)} by the dye alone, so it is not a look its film, its rims or its clock light: draw it on the pools`);
  }
  const looks = [];
  for (const [id, set] of ids) {
    if (litByFilm(set)) {
      const film = { thinGap: 1, clearFilm: set.clearFilm, clearFilmArms: set.clearFilmArms ?? 0 };
      await pools(film);
      const span = await lab.page.evaluate(async () => {
        const h = (await lab.film())?.h ?? [0];
        return h.reduce((m, v) => Math.max(m, v), -Infinity) - h.reduce((m, v) => Math.min(m, v), Infinity);
      });
      if (!(span > 0.1)) throw new Error(`${id}: its clear film was not laid, or has no arms (it spans ${span})`);
    } else if (litByRims(set)) await pools({}, RIMS);
    else if (litByClock(set)) await pools({}, null, TOUCHES);
    const [lg, ...pictures] = await lab.page.evaluate(async ([id, S, air]) => {
      const b64 = (px) => {
        const bytes = Uint8Array.from(px);
        let t = '';
        for (let i = 0; i < bytes.length; i += 8192) t += String.fromCharCode(...bytes.subarray(i, i + 8192));
        return btoa(t);
      };
      const s = lab.look(id).settings;
      const back = (s.layerCount ?? 1) > 1;
      const cam = { backPlate: back, backRotation: back ? 1.1 : 0, ...(air && { bubbles: air }) };
      const lg = s.lampGround ?? 0;
      const draw = async (set) => b64(await lab.render(S, { ...s, ...set }, cam));
      // A look that ships on the lamp under the moiré sheets is drawn twice more with the sheets
      // lifted off (Moiré ink 0), at 0 and as shipped, so the line below can read what the sheets
      // pass. See there.
      const sheeted = lg > 0 && (s.moireAmount ?? 0) > 0;
      // A look lit by the fires, or standing in black ink, is drawn twice more with both at 0 (Embers,
      // 62-2e): the pair the line below reads its difference from. See there.
      const dim = lg > 0 && ((s.fireLamp ?? 0) > 0 || (s.inkWater ?? 0) > 0), lit = dim ? { fireLamp: 0, inkWater: 0 } : {};
      return [lg, await draw({ lampGround: 0 }), lg > 0 ? await draw({}) : null,
        sheeted ? await draw({ ...lit, lampGround: 0, moireAmount: 0 }) : null, sheeted ? await draw({ ...lit, moireAmount: 0 }) : null,
        dim ? await draw({ ...lit, lampGround: 0 }) : null, dim ? await draw(lit) : null,
        (s.clockGlow ?? 0) > 0 ? await draw({ lampGround: 0, clockGlow: 0 }) : null];
    }, [id, S, !litByFilm(set) && litByRims(set) ? RIMS.air.length : 0]);
    const [zero, own, bareZero, bareOwn, litZero, litOwn, gel] = pictures.map((t) => (t === null ? null : Buffer.from(t, 'base64')));
    looks.push([id, lg, zero, own, bareZero && [bareZero, bareOwn], litByFilm(set) ? 'film' : litByRims(set) ? 'rims' : litByClock(set) ? 'clock' : null, litZero && [litZero, litOwn], gel]);
  }
  return { drew: await lab.page.evaluate(() => lab.adapter()), looks };
};

const now = await openLab({ software: true });
let drewNow, looksNow;
try { ({ drew: drewNow, looks: looksNow } = await everyLook(now)); } finally { await now.close(); }
const then = await openLab({ software: true, plugins: [BEFORE_LAMP], tag: 'before-lamp' });
let drewThen, looksThen;
try { ({ drew: drewThen, looks: looksThen } = await everyLook(then)); } finally { await then.close(); }

// SwiftShader reports itself as google / swiftshader (read 2026-10-12 on
// software WebGPU); a Mac's Metal as Apple's. A lab that drew on anything
// but the rasteriser fails here, loudly, whatever the bytes said.
const who = (d) => d ? `${d.vendor} ${d.architecture}`.trim() : 'no adapter';
const cpu = (d) => d?.architecture === 'swiftshader';
check('both labs drew on the CPU rasteriser', cpu(drewNow) && cpu(drewThen), `${who(drewNow)}, ${who(drewThen)}`);
// The plain lab reads its ground in the lamp's own lines, which the control
// has taken out; the control keeps none in the shader, only displayLean.ts's
// names for the lines it folds away. Equal bundles would be the plugin's filter
// matching nothing.
const reads = (js) => js.match(/U\.lampGround/g)?.length ?? 0;
check('the control is another program: the plain lab reads Lamp Ground where the control does not',
  now.js !== then.js && reads(now.js) > reads(then.js), `${reads(now.js)} reads against ${reads(then.js)}`);

const litOf = (px) => { let t = 0; for (let k = 0; k < px.length; k += 4) t += px[k] + px[k + 1] + px[k + 2]; return t / (px.length / 4); };
const rows = looksNow.map(([id, lg, a, own, bare, stood, lit, gel], i) => {
  const [idThen, , b, , , , , gelThen] = looksThen[i];
  if (idThen !== id || a.length !== S * S * 4 || b.length !== a.length || !gel !== !gelThen || (gel && gel.length !== gelThen.length)) return { id, lg, worst: NaN, gel: null, lit: 0 };
  let worst = 0;
  for (let k = 0; k < a.length; k++) { if (k % 4 !== 3) worst = Math.max(worst, Math.abs(a[k] - b[k])); if (gel && k % 4 !== 3) worst = Math.max(worst, Math.abs(gel[k] - gelThen[k])); }
  const apart = (p, q) => { let t = 0; for (let k = 0; k < p.length; k++) { if (k % 4 !== 3) t += Math.abs(p[k] - q[k]); } return t / (p.length * 0.75) / 255; };
  const shipped = own ? apart(own, a) : null;
  // The pair the difference is read from: the look as shipped, or with its fires and black ink at 0.
  const [at0, at1] = lit ?? [a, own];
  const share = lit ? apart(at1, at0) : shipped;
  // What the sheets pass: the picture's light as printed over the same picture with the sheets
  // lifted off, at 0 and as shipped, and the larger of the two (the smaller correction). 1 for a
  // look with no sheets. A lifted picture with no light in it gives NaN or Infinity, and either
  // fails the line below (`!(NaN > 0.06)`, and a reach of 0), as it should: there is nothing to
  // read a share of.
  const sheets = own && bare ? Math.max(litOf(at0) / litOf(bare[0]), litOf(at1) / litOf(bare[1])) : 1;
  const lifted = own && bare ? apart(bare[1], bare[0]) : 0;
  return { id, lg, stood, worst, gel: gel ? litOf(gel) : null, lit: litOf(a), litOwn: own ? litOf(own) : null, moved: share, shipped, dim: !!lit, sheets, lifted, reach: own ? share / sheets : null };
});
const off = rows.filter(r => !(r.worst === 0));
const dark = rows.filter(r => r.lit < 5 || (r.gel !== null && r.gel < 5));
check(`every look at Lamp Ground 0 draws the plate as it was before the lamp, byte for byte (${rows.length} looks)`,
  !off.length && !dark.length && rows.length >= 30,
  `${off.length ? `different: ${off.map(r => `${r.id} ${r.worst}`).join(', ')}; ` : ''}${dark.length ? `black: ${dark.map(r => r.id).join(', ')}` : 'none different'}; on its own clear film: ${rows.filter(r => r.stood === 'film').map(r => r.id).join(', ') || 'none'}; with oil and bubbles: ${rows.filter(r => r.stood === 'rims').map(r => `${r.id} (its light ${r.lit.toFixed(0)} of 765)`).join(', ') || 'none'}; with the clock touched: ${rows.filter(r => r.stood === 'clock').map(r => `${r.id} (its light ${r.lit.toFixed(0)} of 765, its gel under the lamp ${r.gel.toFixed(0)})`).join(', ') || 'none'}`);
// A look turned up draws a different picture from the same look at 0, by
// more than the 6% `npm run lampjudge` calls the ground not reaching it, and
// not a black one. Not "brighter": a look whose own light already glows on
// the black ground (Timbre Shifter's rainbow LED ring) has that light
// filtered by the dye on the lamp, and reads darker there; the first
// version of this line asked for brighter and found four of the ten darker
// (Timbre Shifter 449 to 200 summed over the plate).
// Equal would mean the setting never reached the plate; black, that the
// lamp is dimmed to nothing.
//
// Under the moiré sheets the difference is read through the sheets (27f-9h, 2026-11-12). The
// 6% above was placed in a gap measured on looks with no sheets (lampjudge: a look the ground
// does not reach differs 1 to 3%, the least it reaches 13%), and a sheet is printed film over
// the whole picture: it passes a share of the light, so whatever the ground does to the plate
// arrives at the eye times that share.
// Reported: this line went red on a pull request that touched no moiré look and no shader the
// lamp's ground runs through, "moire-tunnel 6%". Measured: Zoom Tunnel is the Lava Lamp under
// two zoom sheets at 0.6 ink, which pass 39% of the light (mean level 58 of 255 printed and 150
// lifted off at 0; 44 and 114 as shipped). On main it read 6.54% where the Lava Lamp read
// 17.03%; with the Lava Lamp's LED turned from tan to gold the Lava Lamp reads 14.12% and the
// tunnel 5.56%, which is 14.12% times 0.39. The tan LED alone put back gives 6.49%; the ink at 0
// gives 14.12%, the house look's number exactly; the ink at 1 gives 2.26%. So the ground reached
// the tunnel as far as it reaches the Lava Lamp, well clear of the gap, and the line was
// measuring the ink: it had sat half a point over its bar since the pack shipped, waiting for
// any change to the look underneath.
// So the difference under the sheets is divided by what the sheets pass, which asks a sheeted
// look the question the bar was calibrated for. The share is read both ways and the larger one
// used, because the sheets are not the same filter on every look: on Ripple, Garden, Press and
// the tunnel they pass the same share at 0 as on the lamp (0.21 and 0.25, 0.34 and 0.34, 0.23
// and 0.24, 0.39 and 0.39), but Star, Waves and Groove pass 0.64 to 0.68 at 0 and 0.22 to 0.26
// on the lamp, and dividing by the smaller one read Star at 118% of nothing in particular. (Those
// three had a second plate, and on black a second plate's dye is painted over the sheets. Star and
// Waves have one plate since and read alike at both ends; Groove still has two. `npm run lampink`
// holds that reason, 45a-15.) With
// the larger, all seven come out within three points of the same look with its sheets lifted
// at both ends (Star 41% against 42%, Waves 43 and 42, Ripple 53 and 50, Garden 55 and 55,
// Press 54 and 53, Groove 33 and 32, the tunnel 14.3 and 14.1), which is the evidence that
// the division recovers what the ground does to the plate; the line prints both so a reader can
// see when it stops being true.
// Not the obvious things: thinning the tunnel's ink until 6% of the full range shows through
// tunes a look to an instrument and leaves it at the edge again; judging these looks with the
// sheets lifted would stop asking whether the ground reaches the picture when the sheets are on
// (what is divided is still the difference under the sheets, and none of it is still 0); and
// the bar is not moved.
// What this does not hold any more: how dense a sheet's ink may be before the lamp is lost under
// it. At full ink the tunnel passes this line now (2.26% of the picture). `npm run litstage` c4
// holds the ink by the dye it leaves in the frame, and "none black" here still reads the printed
// picture. How much of the lamp must show under the ink is `npm run lampink` (45a-15), which reads
// the difference undivided.
//
// A look whose own dark stands over the plate is read with that dark at 0 (62-2e, the owner,
// 2026-12-27). Embers puts the bulb out for three low fires and stands black ink in the dish, and both
// take their share of whatever the ground sends up, as a sheet does: as shipped it differs by 1.9% (a
// mean of 25 of 765, and the lab has no song to feed the fire), with the ink at 0 by 9.3%, with the
// fire at 0 by 16.6%, and with both at 0 by 56%, beside Classic's 52%. It is not divided out as the
// sheets are, because the ink is no even filter: it stands thickest where the glass is clear, just
// where the ground shows, so the share of light it passes (0.12 at 0, 0.05 on the lamp) is not the
// share of the difference it passes, and dividing gives 16%. What reading the lifted pair would stop
// asking, whether the ground reaches the picture at all with the fire and ink up, is asked beside it:
// the shipped pair may not be the same picture. "None black" still reads the picture as shipped.
const up = rows.filter(r => r.lg > 0);
const flat = up.filter(r => !(r.reach > 0.06) || !(r.shipped > 0) || r.litOwn < 5);
const dimmed = (r) => r.dim ? ` (with its fires and black ink at 0; ${(r.shipped * 100).toFixed(1)}% as shipped)` : '';
const said = (r) => r.sheets === 1 ? `${r.id} ${(r.reach * 100).toFixed(0)}%${dimmed(r)}`
  : `${r.id} ${(r.reach * 100).toFixed(0)}% (${(r.moved * 100).toFixed(1)}% under sheets passing ${(r.sheets * 100).toFixed(0)}%; ${(r.lifted * 100).toFixed(0)}% with them lifted)${dimmed(r)}`;
// At least one: with none on the lamp the line would pass on nothing.
check(`the looks that ship on the lamp draw on it (${up.length}: each differs from itself at 0 by over 6%, read through its moiré sheets where it has them and with its fires and black ink at 0; none black)`,
  up.length > 0 && !flat.length,
  up.length ? up.map(said).join(', ') : 'none ship on the lamp');

const failed = checks.filter(c => !c.ok).length;
console.log(`\n${checks.length - failed}/${checks.length} lampzero checks passed`);
process.exit(failed ? 1 : 0);
