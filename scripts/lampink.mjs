#!/usr/bin/env node
/**
 * The lamp can be seen under the moiré sheets' ink (PLAN 45a-15).
 *
 *   npm run lampink                          every sheeted look (CI)
 *   npm run lampink -- moire-tunnel,moire-star   only these, for a slow machine
 *
 * The moiré looks lay two printed sheets over a dish on a lamp. The more ink
 * a line holds, the less of the lamp comes through, and past some point the
 * dish might as well be painted on black: the drops stop reading as coloured
 * glass and the picture is windows of one colour on nothing. No check asked
 * where that point is. `npm run lampzero` used to, by accident: it wanted
 * every look on the lamp to differ from itself on the black ground by 6% of
 * the picture's range, and Zoom Tunnel's ink held that number to 6.5%, half a
 * point over. When gold replaced its lamp's colour it fell to 5.6% and the
 * line went red with nothing wrong (27f-9h), so lampzero now divides the
 * difference by what the sheets pass. That asks the right question of the
 * ground and none at all of the ink: at full ink the tunnel passes it with
 * its lamp all but gone.
 *
 * So here the difference is not divided. Each look with sheets is drawn on
 * lampzero's plate (four pools, and two that overlap) on its lamp and on the
 * black ground, both as printed, and the mean difference, as a share of the
 * picture's full range, is how far the ground still changes the picture the
 * room sees. It is the front plate alone that is read, without a back plate
 * where a look has one: on black a second plate's dye is painted over the
 * sheets (the last paragraph but one here), so it would differ from any lamp
 * at all. Song Groove with both plates would read 23.7% off a lamp that had
 * gone out.
 *
 * The looks are the pack's own list (src/presetsMoire.ts), not the app's
 * shelf with sheets on it. Zoom Tunnel, the look this is about, left the
 * shelf on 2026-12-24 (src/lib/lavaHold.ts holds it with Lava Lamp), and a
 * list read off the shelf dropped it without a word.
 *
 * Where the bar comes from. It is not read off a look that passes. `npm run
 * lampjudge`'s gallery was judged look by look: the looks whose ground does
 * not reach the picture differ by 1% (the three photographs) to 3% (Ferro
 * Maze). Ink that brings a look down into that band has made it one of them,
 * so the line is the top of the band, 3%. The tunnel's own frames say the
 * same (2026-12-25, drawn here at ink 0, 0.6 and 1 on both grounds): at the
 * 0.6 it ships with, 6.7%, the blue and red drops are plainly dark glass on
 * the lamp and plainly glowing without it; at 1, 2.7%, the two frames are the
 * same gold windows on black and the blue drop has gone from both. 3% is
 * therefore the floor, where the lamp is lost, and not a mark for a good
 * picture. How far above it a look should stay is taste, between 3% and the
 * tunnel's 6.7%, and is the owner's (docs/plan/needs/45a-15-ink-lamp-bar.md).
 * Move FLOOR up when that is answered, never down to fit a look.
 *
 * What could pass while measuring nothing, and what is asked against it:
 *
 *  - the sheets not drawn at all (a setting renamed, a gate folded away): the
 *    lamp would then show at its fullest. So each look is drawn with its
 *    sheets lifted too, and as printed must pass less of its light than two
 *    sheets of its ink would with their lines laid exactly on each other,
 *    which is the most a pair can pass. By plateMoire.ts's own numbers (half
 *    the sheet is line, a full line passes 0.02, clear film 0.92) that is
 *    0.42 at full ink and 0.53 at 0.6. The seven read 0.22 to 0.39, and a
 *    pass under 0.1 is a sheet that has gone solid. (That bound has no
 *    margin left under about 0.3 ink, where two sheets really do pass nearly
 *    what an aligned pair would; no look ships under 0.6.)
 *  - a lamp that has gone out. The difference has no sign, so a black frame
 *    on the lamp side would differ from the lit one and pass. So each look's
 *    lamp with the sheets lifted has to light a quarter of the range, and
 *    neither printed picture may be black.
 *  - a line that cannot go red: the tunnel at full ink is drawn as well and
 *    has to come out under the floor. It is the fault itself, not a stand-in.
 *    It is drawn under the lamp it had when the bar was read (gold, one LED
 *    colour, exposure 0.55, written out below), so retuning Lava Lamp cannot
 *    walk the control over the floor and turn this red with nothing wrong.
 *  - a look that left the pack, or was asked for by a name nothing has.
 *
 * And one thing this explains rather than guards. Read on both grounds, the
 * sheets pass the same share of the light for every look but Song Groove,
 * which passes 0.23 on the lamp and 0.68 on black. When 45a-15 asked why,
 * Star and Waves did it too. The cause is the second plate, not the sheets:
 * Groove is the one look in the pack with a back plate, and Star and Waves
 * had one then, through the house look they start from, and stopped reading
 * high when that look went to one plate. On a lamp both plates and the sheets
 * are filters in one beam, and it makes no difference which comes first. On
 * the black ground a plate is not a filter: its dye is painted as its own
 * light, and the second plate's is painted over the front plate and the
 * sheets (layer1.ts, painted1), so where it has dye it covers the lines.
 * Drawn without its second plate Groove passes 0.25 on black, which is the
 * last line; docs/guide.md tells the user the same thing (Moiré Sheets).
 *
 * SwiftShader is enough and is the point: the pictures are compared with each
 * other, one program and one machine, and never with a Mac's. One evaluate a
 * picture, as base64: the protocol refuses a large answer and calls it a lost
 * page (lampzero, 53-16g). Every picture of a look is asked for from one lean
 * display (`leanFrom`, the lamp and the sheets both on), because building one
 * is most of the time this takes: three minutes each on a slow cloud core,
 * seconds in CI. `npm run leandisplay` holds that a lean display draws what
 * the whole one does.
 */
import { openLab } from './lab.mjs';
import { POOLS } from './lampcontrol.mjs';
import { MOIRE_LOOKS } from '../src/presetsMoire.ts';

const S = 192;
const FLOOR = 0.03;
/** The most two sheets of this ink can pass, their lines aligned (MOIRE_INK 0.02, MOIRE_FILM 0.92, half the sheet line). */
const aligned = (ink) => (0.5 + 0.5 * (1 - ink * 0.98) ** 2) * (1 - ink * 0.08) ** 2;
const TUNNEL = 'moire-tunnel', GROOVE = 'moire-star';
/** The lamp Zoom Tunnel shipped with when the floor was read off it: the control's, whatever the look has now. */
const TUNNEL_LAMP = { ledPlatform: true, ledMode: 'single', ledColor: '#ffc457', ledSpeed: 0, exposure: 0.55 };
/** The least a look's lamp has to light with the sheets lifted, a quarter of the range: the seven read 115 to 177. */
const LAMP_LIT = 64;
const only = process.argv[2]?.split(',') ?? null;

const wanted = MOIRE_LOOKS.map((l) => l.id).filter((id) => !only || only.includes(id));

const checks = [];
const check = (name, ok, detail) => {
  checks.push({ name, ok });
  console.log(`${ok ? ' ok ' : 'FAIL'}  ${name}\n        ${detail}`);
};

const lab = await openLab({ software: true });
const looks = [];
let adapter;
try {
  const sheeted = await lab.page.evaluate(async ([pools, ids]) => {
    await lab.create(128);
    for (const p of pools) lab.dye(...p);
    lab.flush(); await lab.step(2);
    return ids.map((id) => [id, lab.look(id).settings])
      .map(([id, s]) => ({ id, ink: s.moireAmount ?? 0, lamp: s.lampGround ?? 0, two: (s.layerCount ?? 1) > 1 }));
  }, [POOLS, wanted]);
  for (const look of sheeted) {
    const draw = async (lampGround, moireAmount, back = false, more = {}) => Buffer.from(await lab.page.evaluate(async ([id, S, set, back]) => {
      const px = Uint8Array.from(await lab.render(S, { ...lab.look(id).settings, ...set },
        { leanFrom: { lampGround: 1, moireAmount: 1 }, backPlate: back, backRotation: back ? 1.1 : 0 }));
      let t = '';
      for (let i = 0; i < px.length; i += 8192) t += String.fromCharCode(...px.subarray(i, i + 8192));
      return btoa(t);
    }, [look.id, S, { ...more, lampGround, moireAmount }, back]), 'base64');
    // Both grounds, as printed and with the sheets lifted: the front plate alone.
    const at = async (ink, back) => ({ black: await draw(0, ink, back), lamp: await draw(look.lamp, ink, back) });
    look.printed = await at(look.ink);
    look.lifted = await at(0);
    if (look.id === TUNNEL) look.full = { black: await draw(0, 1, false, TUNNEL_LAMP), lamp: await draw(1, 1, false, TUNNEL_LAMP) };
    if (look.two || look.id === GROOVE) look.both = { printed: await at(look.ink, true), lifted: await at(0, true) };
    looks.push(look);
  }
  adapter = await lab.page.evaluate(() => lab.adapter());
} finally { await lab.close(); }

/** A picture's mean level, 0 to 255, over its three colours. */
const lit = (px) => { let t = 0; for (let k = 0; k < px.length; k++) if (k % 4 !== 3) t += px[k]; return t / (px.length * 0.75); };
/** How far the ground changes the picture: the mean difference between the grounds over the full range. */
const lampIn = ({ black, lamp }) => {
  let t = 0;
  for (let k = 0; k < lamp.length; k++) if (k % 4 !== 3) t += Math.abs(lamp[k] - black[k]);
  return t / (lamp.length * 0.75) / 255;
};
const passes = (printed, lifted, ground) => lit(printed[ground]) / lit(lifted[ground]);
const pct = (v) => `${(v * 100).toFixed(1)}%`;

check('the plate drew on the CPU rasteriser', adapter?.architecture === 'swiftshader', adapter ? `${adapter.vendor} ${adapter.architecture}` : 'no adapter');

for (const l of looks) {
  l.share = lampIn(l.printed);
  l.bare = lampIn(l.lifted);
  l.pass = { black: passes(l.printed, l.lifted, 'black'), lamp: passes(l.printed, l.lifted, 'lamp') };
}
// Seven shipped when this was written: a pack that lost one, a look taken off
// its lamp or given clear sheets, or a name misspelt would otherwise leave quietly.
const odd = looks.filter((l) => !(l.lamp > 0 && l.ink > 0));
const unknown = (only ?? []).filter((id) => !wanted.includes(id));
check(`every look of the moiré pack has its sheets on and is on a lamp${only ? ' (only the looks asked for)' : ', and there are at least four'}`,
  looks.length >= (only ? 1 : 4) && !odd.length && !unknown.length,
  [...looks.map((l) => `${l.id} ${l.lamp}`), ...unknown.map((id) => `${id} is no look of the pack`)].join(', ') || 'none');

check('the sheets are drawn: each look as printed passes less of its light than two sheets of its ink could with their lines aligned',
  looks.length > 0 && looks.every((l) => l.pass.lamp < aligned(l.ink) && l.pass.lamp > 0.1),
  looks.map((l) => `${l.id} ${l.pass.lamp.toFixed(2)} (under ${aligned(l.ink).toFixed(2)} at ink ${l.ink})`).join(', '));

const lost = looks.filter((l) => !(l.share > FLOOR && lit(l.lifted.lamp) >= LAMP_LIT && lit(l.printed.lamp) >= 5 && lit(l.printed.black) >= 5));
check(`the lamp can be seen under the ink: each look on its lamp differs from itself on black by over ${pct(FLOOR)} of the picture, as printed, neither is black, and the lamp is lit (${LAMP_LIT} of 255 with the sheets lifted)`,
  looks.length > 0 && !lost.length,
  looks.map((l) => `${l.id} ${pct(l.share)} at ink ${l.ink} (${pct(l.bare)} with the sheets lifted, the lamp at ${lit(l.lifted.lamp).toFixed(0)})`).join(', '));

const tunnel = looks.find((l) => l.id === TUNNEL);
if (tunnel || !only) {
  const full = tunnel ? lampIn(tunnel.full) : NaN;
  check(`and that line can go red: at full ink Zoom Tunnel's lamp is lost, under ${pct(FLOOR)}, with the picture still lit`,
    full < FLOOR && lit(tunnel.full.lamp) >= 5, `${(full * 100).toFixed(2)}%, against ${pct(tunnel?.share ?? NaN)} as shipped`);
}

const groove = looks.find((l) => l.id === GROOVE);
if (groove || !only) {
  const two = groove?.both && { black: passes(groove.both.printed, groove.both.lifted, 'black'), lamp: passes(groove.both.printed, groove.both.lifted, 'lamp') };
  check('on black a second plate is painted over the sheets, and on the lamp it is under the same light: Groove passes over half, and twice its lamp, on black with both plates, and the same on both grounds with the front one alone',
    !!two && two.black > 0.5 && two.black > 2 * two.lamp && Math.abs(groove.pass.black - groove.pass.lamp) < 0.05,
    two ? `two plates ${two.black.toFixed(2)} on black, ${two.lamp.toFixed(2)} on the lamp; one plate ${groove.pass.black.toFixed(2)} and ${groove.pass.lamp.toFixed(2)}` : 'no Groove with two plates');
}

const failed = checks.filter((c) => !c.ok).length;
console.log(`\n${checks.length - failed}/${checks.length} lampink checks passed`);
process.exit(failed ? 1 : 0);
