/**
 * The gap between the two glasses: its shape, its rest, and how a press closes
 * it as a squeeze film, with the air it shuts out.
 *
 * Kernels moved here from `wgsl/fluid.ts` as they were (PLAN 19ai-6); that file's
 * header says what the WGSL port changes everywhere, and `KERNELS` there is still
 * the one table every pass is asked for by name.
 */

import { HEAD, W } from './shared';
import { HEAT_ROUND_WGSL } from '../halfStore';
import { AIR_LIFT_GROUPS, STEFAN_FILM } from '../../fluid/constants';
import { DISH_GAP_RANGE, DISH_REST_GAP } from '../../../lib/turntable';

/* The gap field's rest number and its floor and ceiling, in gap units (lib/turntable.ts, PLAN 38r): one source for every kernel here. */
const GAP_REST = DISH_REST_GAP;
const GAP_FLOOR = DISH_GAP_RANGE[0];
const GAP_TOP = DISH_GAP_RANGE[1];

/*
  What `airLiftTiles` and `airExclude` must agree on to the bit, or the sums
  the one takes are not of what the other stores: the liquid's share of a
  cell's column with `a` of it air, how much of the cell's dye stays when
  that share goes from `lWas` to `lNow` (the comment on `airLiftTiles`),
  the dye as both read it, never negative and never non-finite, and
  `airRing`, the dye a full column of the liquid beside a cell holds: what
  flows into the cell when air leaves it and nothing was displaced to take
  its place (a pop). A cell that was more than half liquid (the column
  under a ball that did not span the gap, a pancake's soft edge) answers for
  itself. A cell that was air looks outward along eight rays for the first
  cell that was liquid before this step, and weighs the eight by one over
  their distance, so each side of a hole brings its own colour and a hole
  between two colours fills as a blend, nearest side strongest. The rays
  step a cell at a time near the cell and an eighth of the way gone further
  out (about fifty loads to cross a 1024 plate), so the reach is the plate
  and the cost stays that of a bubble's footprint on the one step it pops.
  It reads `dye` and `wet`, which both kernels bind under those names.
  `wet` is `airLevels`' (airLevels.ts): for each cell the liquid that stands
  in it before the levelling, and the liquid that should.
*/
const AIR_SHARE = /* wgsl */ `
fn airKeep(lNow: f32, lWas: f32) -> f32 {
  return select(select(1.0, lNow / lWas, lNow < lWas && lWas > 1e-6), 0.0, lNow <= 1e-5);
}
fn airDye(raw: vec4f) -> vec4f { return select(vec4f(0.0), max(raw, vec4f(0.0)), finite4(raw)); }
fn airRing(p: vec2i, n: i32, here: vec4f, lWas: f32) -> vec4f {
  if (lWas > 0.5) { return here / lWas; }
  var rays = array<vec2i, 8>(vec2i(1, 0), vec2i(1, 1), vec2i(0, 1), vec2i(-1, 1),
                             vec2i(-1, 0), vec2i(-1, -1), vec2i(0, -1), vec2i(1, -1));
  var sum = vec4f(0.0);
  var weight = 0.0;
  for (var r = 0; r < 8; r++) {
    let ray = rays[r];
    let len = length(vec2f(ray));
    var k = 1;
    loop {
      let q = p + ray * k;
      if (q.x < 0 || q.y < 0 || q.x >= n || q.y >= n) { break; }
      let l = wet[q.x + q.y * n].x;
      if (l > 0.5) {
        let w = 1.0 / (f32(k) * len);
        sum += w * airDye(textureLoad(dye, q, 0)) / l;
        weight += w;
        break;
      }
      k += max(1, k / 8);
    }
  }
  return select(vec4f(0.0), sum / max(weight, 1e-9), weight > 0.0);
}
`;

export const GAP_KERNELS: Record<string, string> = {
  // The plate gap and its rate of change. A.a.x is 1 when there is a delta to fold in, A.a.w 1 to lay the gap at rest.
  /*
    The gap between the two glasses, and how a press changes it.

    Three things were wrong here and all three were felt as "pressing does
    not do enough".

    **The plates were flats.** The gap was a constant, so the two glasses sat
    perfectly parallel — which no real pair of clock glasses does. The rest
    gap is a dome now: `plateCurve` below zero makes them touch in the middle
    and open toward the rim, above zero makes the rim the tight part. That is
    what decides where dye gathers and which way a press throws it, and with
    a flat gap a press could only ever push radially outward from wherever
    the finger was.

    **The press was over in a twelfth of a second.** The gap sprang back a
    fixed 0.005 a step across a range of 0.025, so it fully recovered in five
    steps, and `dhdt` — the squeeze that actually moves liquid — halved every
    step, a seventeen-millisecond half-life. Both are rates now, from
    `gapSpring` and `gapMemory`.

    **And the release did nothing.** `dhdt` was only ever written from the
    press delta, so the plates coming back apart contributed nothing: liquid
    was pushed out and never drawn back. The spring's own motion goes into
    `dhdt` here, so a press now pushes and its release pulls — which is what
    a squeeze between two wet glasses does, and why it redistributes dye
    instead of simply shoving it.
  */
  /*
    The gap at rest, laid down directly.

    The plate used to be filled with a flat 0.03 and then *spring* toward the
    dome, and the two disagreeing is a pump: at the middle the gap grows,
    which draws liquid in, and at the rim it shrinks, which pushes liquid off
    the edge. With the spring turned into a slow rate that is several seconds
    of the plate sucking toward its middle on every start, clear and look
    change — reported from the front as "all of the liquid is getting pulled
    toward a drain in the center", and measured as 10-20% more inward flow
    than a flat plate.

    So the fill knows the shape. A plate that starts at rest has nothing to
    settle toward and pumps nothing.
  */
  /*
    The glasses change shape, and the liquid between them keeps its dents (F).

    Re-laying the gap outright was the first version and it is a trap: the
    plate shape is a per-plate patch target, so the room camera or a sound
    mapping can drive it every frame — and re-laying writes the rest shape
    *and zeroes the rate*, which would wipe a live press sixty times a second
    for as long as the modulation ran.

    So a change of shape is a shift rather than a reset: every cell moves by
    the difference between the old rest and the new one, which leaves whatever
    a press had pushed it away from rest exactly where it was. The rate is not
    touched, because changing which glasses are on the desk is not a squeeze
    and should not pump the liquid.

    A.a.x is the shape it was laid at, A.a.y the shape it is going to; A.a.z
    and A.a.w the cover's gap before and after (PLAN 38r-5).

    The dome is added to the cover's height, not scaled by it: the glasses'
    shape is a matter of metres (how far their curves part), and a glass
    floating higher on more liquid parts from the other by the same shape
    shifted up, not by a deeper one. At the default cover, 0.03, the two are
    the same number.
  */
  gapReshape: `${HEAD}
@group(0) @binding(2) var src: texture_2d<f32>;
@group(0) @binding(3) var dst: texture_storage_2d<rgba32float, write>;
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let d = uvOf(id) - vec2f(0.5);
  let r2 = clamp(dot(d, d) * 4.0, 0.0, 1.0);
  let k = (r2 - 0.5) * 2.0;
  let was = grooved(clamp(A.a.z - ${GAP_REST} * A.a.x * k, ${GAP_FLOOR}, ${GAP_TOP}), uvOf(id), A.b.x);
  let now = grooved(clamp(A.a.w - ${GAP_REST} * A.a.y * k, ${GAP_FLOOR}, ${GAP_TOP}), uvOf(id), A.b.y);
  let s = textureLoad(src, vec2i(id.xy), 0);
  textureStore(dst, vec2i(id.xy), vec4f(clamp(s.r + (now - was), ${GAP_FLOOR}, ${GAP_TOP}), s.g, s.b, s.a));
}`,

  squeezeUpdate: `${HEAD}
@group(0) @binding(2) var sq: texture_2d<f32>;
@group(0) @binding(3) var addT: texture_2d<f32>;
@group(0) @binding(4) var sheetT: texture_2d<f32>;
@group(0) @binding(5) var handT: texture_2d<f32>;
@group(0) @binding(6) var glassT: texture_2d<f32>;
@group(0) @binding(7) var dst: texture_storage_2d<rgba32float, write>;
/*
  How much of this cell the palm covers: 0 none of it, 1 all of it (PLAN
  38w-19e). The Press is laid on the hands' grid (\`handT\`, 192 across), where
  a cell is under the palm or it is not, and comes up to the solver by a
  bilinear, so a solver cell on the palm's edge gets a share of the press. The
  share is this: the same bilinear, of "is that cell of the hands' grid
  pressed at all". Of being pressed and not of how hard, because the hand is
  laid as three discs one inside another (sim/pressLay.ts): a cell where the
  inner disc ends is still wholly under the outer one, and goes all the way
  down. A press no cell of the hands' grid shows was laid at the solver's own
  cells, which are their own share: 1.
*/
fn palm(at: vec2i) -> f32 {
  return select(0.0, 1.0, textureLoad(handT, at, 0).a < 0.0);
}
fn palmShare(id: vec2u) -> f32 {
  let l = vec2f(textureDimensions(handT));
  let p = (vec2f(id) + 0.5) / S.n * l - 0.5;
  let i = floor(p);
  let f = p - i;
  let lo = vec2i(clamp(i, vec2f(0.0), l - 1.0));
  let hi = vec2i(clamp(i + 1.0, vec2f(0.0), l - 1.0));
  let share = mix(mix(palm(lo), palm(vec2i(hi.x, lo.y)), f.x), mix(palm(vec2i(lo.x, hi.y)), palm(hi), f.x), f.y);
  return select(1.0, share, share > 0.0);
}
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let s = textureLoad(sq, vec2i(id.xy), 0);
  // Where this cell sits on the plate: 0 in the middle, 1 at the rim.
  let d = uvOf(id) - vec2f(0.5);
  let r2 = clamp(dot(d, d) * 4.0, 0.0, 1.0);
  // The dome the two glasses leave when nothing is pressing on them.
  let rest = grooved(clamp(S.cover - ${GAP_REST} * S.plateCurve * (r2 - 0.5) * 2.0, ${GAP_FLOOR}, ${GAP_TOP}), uvOf(id), S.groove);
  // A.a.w: a plate laid at rest by a clear, a regrid or a new cover (layGapRest in core.ts). It was a kernel of its
  // own, gapRest, with this same line in it: one pipeline fewer for the opening to wait for (PLAN 53-12d-4i).
  // The curve is negated, because the sign was the other way round to every description of it. types.ts and the two
  // notes above all say the same thing — below zero the glasses touch in the middle and open toward the rim, above
  // zero the rim is the tight part and the liquid pools in the centre — and the formula did the opposite at both
  // ends. Nothing could tell: the dome fed the squeeze film and no look sets it, and depth did not reach the flow
  // until depth became a mobility on the transport, so the shape had never been visible.
  if (A.a.w > 0.5) { textureStore(dst, vec2i(id.xy), vec4f(rest, 0.0, 0.0, 0.0)); return; }
  var gap = s.r;
  var dhdt = 0.0;
  var pressed = false;
  if (A.a.x > 0.5) {
    let dg = textureLoad(addT, vec2i(id.xy), 0).a;
    if (dg != 0.0) {
      pressed = true;
      // A press closes the gap (down to the floor); the one thing that
      // opens it is a press's lift (lib/squish.ts), and that brings the
      // glass back up to where it rests, never past it. Uncapped, at the
      // default look's spring (half back to rest in about 1,450 steps, 24 s)
      // the lift opened the film to 0.081 against a rest of 0.030 and held
      // it for tens of seconds, and to 0.053 even on the lab's spring, forty
      // times the app's (check-skeptic, pre-push review). A gap already past
      // rest is left where it is, not pulled down.
      var g2 = max(${GAP_FLOOR}, gap + dg);
      if (dg > 0.0) { g2 = min(g2, max(gap, rest)); }
      /*
        On the old plate the palm's edge stops where the palm does (PLAN
        38w-19e). A cell the palm covers a share c of holds two films: under
        the palm the glass comes down, to the floor and no further; beside it
        the glass stays at rest. What the texel keeps is the mean of the two,
        so the lowest it can go is c of the floor and the rest of it at rest,
        reached on the very step the cells wholly under the palm reach the
        floor: the share of the press laid here is c of theirs. (Say the
        film under the palm is p, so h = c p + (1 - c) rest. A step takes p
        to max(floor, p + dg/c), and h to max(c floor + (1 - c) rest, h + dg).)

        It had only the floor. A cell a sixty-fourth under the palm took a
        sixty-fourth of the press on every step the hand was held, against
        the whole cell's floor, and went on closing for hundreds of steps
        after the palm itself had stopped, as if the glass were being pressed
        flat where no hand is. Two such cells on a rim of radius 5 pushed out
        liquid at a rate that did not fall, -0.098 of gap a second after 240
        held steps and -0.093 after 360, on a flat plate and a domed one
        alike, and a softer edge to the disc, which has more such cells, made
        it worse (npm run heldpress, the line for the rim).

        A gap already below that, one the palm has passed over whole and is
        now leaving, is left where it is for the spring to open, never lifted
        by a press. A thin gap has its own law, next.
      */
      if (dg < 0.0 && A.a.y < 0.5) {
        let c = palmShare(id.xy);
        g2 = max(g2, min(gap, mix(rest, ${GAP_FLOOR}, c)));
      }
      /*
        On a thin gap (A.a.y) a press closes the film as a film under a load
        does: the liquid has to leave through the gap it is closing, whose
        resistance goes as 1/h³ (Reynolds; Stefan's law for two plates,
        F = 3πμR⁴ḣ / 2h³), so under a steady hand the glass comes down fast
        and slows as the film thins, dh/dt = −a (h/h₀)³, never quite reaching
        the floor. \`dg\` is the hand's rate at the rest gap h₀, as the
        Press lays it; integrated exactly over the step, 1/h² grows by
        2a/h₀³. Laid as a straight subtraction, the Press's bowl took the
        film from rest to the floor in one step, and the liquid it pushed out
        crossed 75 cells of a 384² solver in that step, past anything the
        dye's carry can follow (npm run presslift). The rate's other
        factors, the palm's size and the liquid's viscosity, stay in the
        hand's own number: a thicker liquid does not yet press slower.
      */
      if (dg < 0.0 && A.a.y > 0.5) {
        let h0 = max(rest, ${GAP_FLOOR});
        g2 = max(${GAP_FLOOR}, inverseSqrt(1.0 / (gap * gap) + 2.0 * (-dg) / (h0 * h0 * h0)));
      }
      dhdt += (g2 - gap) / max(S.dt, 0.0001);
      gap = g2;
    }
  }
  /*
    The rhythm sheet's change this step (A.a.z; lib/sheet.ts, PLAN 27f-4),
    laid as solved. Not as a press: the sheet's solve is already the film
    draining under it (lubrication, the film's own resistance), so a
    Stefan closing on top would count that resistance twice, and the ring
    it lifts round its dent is the sheet past rest, which a press's ceiling
    would cut off. Cut, it would ratchet: the ring's rise dropped, its
    fall laid in full, every kick leaving the gap a little closer where the
    ring went. Only the floor holds.

    And the floor keeps what it took (\`owed\`, the texel's fourth number).
    On a dome (Plate Shape below zero) the middle rests near the floor, and
    a dent there closes more than the gap has: the floor refuses the rest
    of it. Given back in full as the sheet lets go, the opening then landed
    past rest by all that was refused, and every kick near the middle left
    the gap a little more open: at Plate Shape −1, a dozen default kicks
    left the middle a whole dent past rest and the dish's mean 10% of a
    dent open (the review of #452). So what the floor refuses is owed, and
    the sheet's openings pay it before they open the gap: the gap is the
    floor or rest minus the dent, whichever is higher, as the sheet's own
    state says, however many kicks. It takes the spring as the gap does
    (the dent it stands for is pulled back by it too). The kick is also
    pressed no deeper than the dome's rest under it (pressKick), so what
    is owed is the dent's inner flank, not its middle.

    And not \`pressed\`. Setting it everywhere the sheet moved (which is every
    cell: the solve is a sum of sines) stopped the memory below for every
    other press while any kick's sheet was live: a hand press's push after
    it went from −4.5e2 a step to under 3. The memory must not repeat the
    sheet's own rate (the solve already carries it on), so the rate it
    remembers (the texel's third number) is this step's without the
    sheet's, and every other press keeps its tail.
  */
  var sheetRate = 0.0;
  var owed = s.a;
  /*
    On a thin gap the third number is the dent the glass holds here: what the
    clock glass and the piles have closed so far (\`glassT\`), less what they
    have given back. Each lays only its own change of dent, so their sum is
    where the glass stands, and the spring below pulls the film to that and
    not to rest (PLAN 59-57m). The rhythm sheet comes beside them in \`sheetT\`
    and is not held: it reckons the spring's part itself (lib/sheet.ts). A.a.y
    is 2 where the number is not a dent (the old plate's rate, a picture put
    back). A.a.z says which came: 1 the sheet, 2 the glass, 3 both.
  */
  var held = select(0.0, s.b, A.a.y > 0.5 && A.a.y < 1.5);
  if (A.a.z > 0.5) {
    let glass = textureLoad(glassT, vec2i(id.xy), 0).r;
    let dw = textureLoad(sheetT, vec2i(id.xy), 0).r + glass;
    held -= glass;
    if (dw != 0.0) {
      let want = gap + dw - owed;
      let g2 = max(${GAP_FLOOR}, want);
      owed = g2 - want;
      sheetRate = (g2 - gap) / max(S.dt, 0.0001);
      dhdt += sheetRate;
      gap = g2;
    }
  }
  /*
    The squeeze a press leaves behind (gapMemory): after the press, and
    never more than the gap has room to give.

    The memory keeps a press's rate going for a while after the press, which
    is how a press lasts longer than the step it lands on. It does not move
    the gap, so what it pushes out is liquid from a film that is not getting
    any thinner, and two ways that went on without end:

    Under a press that is still on. It was added to the press's own rate
    every step, so a press held on one place summed its rate over the whole
    half-life (0.22 s of the plate's time, three hundred steps at Classic's
    dt, many seconds on a slow machine): a cell closing by a little each
    step pushed out about three hundred times what it lost, and a cell
    already on the floor, which can close no further, kept pushing all the
    same. A bubble presses its footprint on every step, so every trapped
    bubble on a calm Classic plate was a source that never let up, and the
    plate flowed out from it everywhere: with the default look's glass, a
    held press's far plate went on at 3.35e-2 once its gap sat on the floor,
    with -8.5 a second of remembered closing under it (check-skeptic, npm
    run heldpress), and the bubble's rim, closing a little a step, at
    several hundred.

    So while a press is on, the source is what the gap really does, as mass
    conservation says it is; the memory takes over only once the press has
    gone, from the rate of its last step, and a remembered closing stops
    when the film can close no further. The remembered opening of a release
    is left as it was. That the memory pushes liquid without moving the gap
    at all is still a shortcut, written into PLAN.md.

    And not on a thin gap (A.a.y; PLAN 18a-5). There the film is a Stokes
    flow, with no inertia to carry a press past its hand: the glass stops
    closing the step the load comes off, and the liquid it moved is the
    gap's own change, which is what the thin solve reads (hsDivergence's
    gapBefore), never this rate. So the memory pushed nothing there; it only
    left the rate this texel reports (readSqueeze, the checks) a quarter of a
    second of a press that had gone, on top of the spring's own motion, which
    the next step then remembered too. The press now lasts as long as its
    hand does, a rate laid as each step's share of it (pressOverStep in
    sim/pressLay.ts), and on a thin gap this rate is what the gap does.
  */
  if (!pressed && A.a.y < 0.5) {
    let room = (gap - ${GAP_FLOOR}) / max(S.dt, 0.0001);
    dhdt += max(s.b * S.gapMemory, -room);
  }
  /*
    The spring back toward the dome, and its motion counts.

    On a thin gap, against the film's suction (PLAN 38l). The spring was the
    same fraction of what is left whatever the gap, so a glass pressed nearly
    flat came away as easily as one barely dented, and two wet glasses do
    not part like that: to open, the gap has to draw the liquid back in
    through itself, and that resistance goes as 1/h³, the press's own law
    (Stefan, F = 3πμR⁴ḣ/2h³, above). Under the glass's restoring force
    K(h₀ − h) the gap then opens at k(h₀ − h)(h/h_s)³: slow while the film
    is thin, quick as it opens, the glass peeling and then letting go.

    k is the look's spring (Press Lift, glassSpring, by the second) at the
    film a full press leaves, h_s = STEFAN_FILM of the rest gap, not at
    rest. Glass is stiff: a real clock glass let go is back as fast as the
    film lets the liquid in, so the time a person sees is the thin film's,
    and that is the time Press Lift has always set ("the ring a press
    pushed out is a third of the way back in a second", npm run presslift).
    Read at rest instead, the same dial left a full press stuck for minutes
    ((0.2)³ of its rate). Shallower dents, a tap or a kick's, come back that
    much quicker, which is what stiff glass on a thick film does.

    Integrated over the step with the depth held, so the step takes
    1 − (1 − k)^((h/h_s)³) of what is left and never overshoots. A film past
    rest (the sheet's ring) closes the same way, faster as it is thicker, at
    most at twice the rest gap. \`npm run stefan\` holds the law at two
    depths. The old plate keeps its spring, which its looks were tuned on:
    there the gap only shapes how long the film stays thin.

    Where the glass itself is held down, home is not rest. The spring
    stands for the glass going back to where nothing presses it, and a glass
    under a hand is pressed: the film there goes back to rest less the dent
    the glass holds. It went to rest whatever the glass did, and each layer
    guessed on the CPU what the spring would take and laid that again, by
    the film it knew: its own. With the bass's palm on the same film the
    spring took far less than the guess, so every step pressed the
    difference in for good, and Lava Pop's kick ran the middle of the plate
    to its floor in a second and squeezed all its dye out (the white disc;
    npm run glassload reads 48% of rest under where the same glass stood with no
    spring, 0% now). A palm's own press is not in the dent: the spring takes
    it back at the suction's rate, as before.
  */
  var spring = S.gapSpring;
  var home = rest;
  if (A.a.y > 0.5) {
    home = max(${GAP_FLOOR}, rest - held);
    let x = clamp(gap / max(rest, 0.004), 0.0, 2.0) / ${STEFAN_FILM.toFixed(3)};
    spring = 1.0 - pow(clamp(1.0 - S.gapSpring, 0.0, 1.0), x * x * x);
  }
  let g3 = gap + (home - gap) * spring;
  dhdt += (g3 - gap) / max(S.dt, 0.0001);
  let out = vec4f(g3, dhdt, select(dhdt - sheetRate, held, A.a.y > 0.5), owed * (1.0 - spring));
  textureStore(dst, vec2i(id.xy), select(vec4f(rest, 0.0, 0.0, 0.0), out, finite2(out.xy) && finite2(out.zw)));
}`,

  /*
    Where air is, dye is not — and it went somewhere (H6 · A).

    A bubble is a hole, so the liquid under it has to leave. The first
    version of this scaled the dye down: dye *= 1 - air. That empties a
    bubble perfectly and it is wrong, because the dye does not go anywhere —
    it is destroyed. A bubble that drifts on leaves a scar of clear plate
    behind it, and a plate with bubbles on it slowly loses all its colour.

    Measured, which is how it was caught: with the bubbles cleared away, the
    cells they had been standing on read 0.002 against 0.792 around them. The
    dye never came back because there was none left to come back.

    So this moves the dye instead. Between each pair of neighbouring cells,
    liquid flows from the one with more air in it to the one with less, in
    proportion to the difference — the same exchange in both directions, so
    what one cell loses another gains and the total is unchanged. Run every
    step, it walks the dye out of a bubble and piles it against the rim,
    which is where the plan wants it: the bright ring around a bubble is
    real dye that was pushed there, and it moves with the liquid.

    A.a.x is bubbleClear, the rate. The four flows are each at most a
    quarter of the cell, so nothing can push a cell below zero.
  */
  /*
    Where air is, dye is not — and it only moves when the air changes (PLAN
    38h-16f, 38h-16k).

    Before this, `airExclude` multiplied the dye by `1 - bubbleClear * air` on
    every step, so a column a ball filled a third of drained to nothing in
    about a second (0.67^n), and every unit of dye removed was deleted.

    A bubble displaces liquid, and the dye goes with the liquid it displaces.
    So exclusion acts on the change in the air's share:

      keep = (1 - clear * now) / (1 - clear * was)   when now > was
      keep = 1                                        otherwise

    A still ball has `was == now`, so `keep == 1` and its column holds
    `1 - share` indefinitely. A fresh pocket arriving from `was = 0` to
    `now = 1` still clears to 0 immediately. A pocket growing in steps
    telescopes to `1 - clear * now` regardless of step count.

    Where the dye removed (`here - stay`) goes.

    The first answer to that (38h-16f) laid it in the four free cells beside
    the pocket, along the bubble's radius. That keeps the plate's total and it
    is not what a liquid does. Reported by `npm run bubbleround`, red on main
    from that merge on ("ray 92 goes from 2 to 42, no edge to read"): the
    check reads a bubble's dark rim against the lit liquid just outside it,
    and the liquid just outside every fresh bubble had gone dark. Measured in
    the lab on the check's own row of four bubbles: resting dye 2.99 a cell,
    the cells beside a bubble up to 8.07, 2.7 times their dye, so their
    luminance fell from 53 to 15–20; and under a bubble drifting half a cell a
    step the dye ahead of it piled to 8.58 while the wake behind stayed at
    0.0 for the whole track, the total creeping up 0.23% in 80 steps against
    the pile's cap.

    A liquid is incompressible: the volume a bubble takes cannot be squeezed
    into the liquid beside it, so the concentration there does not rise. What
    the real dish does with it is two things, and this does those.

    A bubble that moves displaces no volume on balance. The liquid ahead of
    it goes round and closes in behind (in a slow flow each parcel ends
    nearly where it began), so what the leading cells give up belongs in the
    cells the trailing edge has just left: `fill`, the dye displaced over the
    plate this step for each unit of liquid share displaced, times this
    cell's gain in liquid share. In an evenly dyed layer that is exactly the
    resting dye, so the wake fills level and nothing piles.

    A bubble that grows does displace volume, and in an open dish that
    volume has only one place to go, which is up: the level of the whole
    layer rises. The rise crosses the plate as a shallow-water wave at
    sqrt(g h), 0.14 m/s for a 2 mm layer, so across a 100 mm plate in under a
    second; the dye field is an amount per cell (the column's dye, not a
    concentration), so a higher level is every cell's dye scaled up by the
    same factor, `1 + rise`. It is a factor and not an added amount so that
    no colour appears in clear water. For the check's four bubbles it is
    0.3% and cannot be seen, which is the point: a real bubble does not
    announce itself by darkening the liquid round it.

    A bubble that pops gives volume back, and the liquid round the hole
    flows in to take it: the hole fills with the colour beside it, and the
    level of the whole layer falls by the volume the hole took, which is
    the rise above run backwards. The colour beside it is `airRing` (the
    comment on AIR_SHARE): a full column of the nearest liquid on each side,
    so a hole between two colours closes as a blend and a round hole closes
    round. Before this the solver gave a popped hole nothing and the CPU
    filled it from a readback mirror frames old (fillPoppedHoles, removed
    with this); measured in the lab on a 12 cell bubble held and popped, the
    hole stood at 0.00 on the solver alone and now fills to 2.84–2.91 of the
    pool's 2.99 on the step it pops, the pool falling from 3.00 back to
    2.99 and the plate's total moving by 0.2 in 70074.

    So over the plate, each step, `airLiftTiles` and `airLiftFold` sum the
    dye displaced where the liquid's share fell (`moved`), the liquid share
    lost there and gained elsewhere, the dye that stays (`stayed`), the dye
    found in cells that are all air and were already (`leak`, what the
    carries' interpolation lets back into a pocket), and `pop`, the dye the
    ring would lay if every share gained were filled from it. With `back`
    the share of the lost volume that was given back somewhere (1 for a
    drift, 0 for pure growth) and `short` the share of the gained volume
    that nothing was displaced to fill (0 for a drift or growth, 1 for a
    pop alone):

      fill  = moved / max(lost, gained)            per unit of share gained
      owed  = moved * (1 - back) + leak            what has no hole to go to
      drawn = pop * short                          what the holes take in
      level = (stayed + owed) / (stayed + drawn)   on every cell's own dye
      hole  = level * short                        of the ring, per share gained

    and sum(out) = stayed * level + fill * gained + drawn * level
                 = stayed + moved + leak: the plate's total is kept to the
    float in growth, drift and pop alike, and a bubble that appears and pops
    over still liquid leaves the plate as it found it (the level rises by
    what it displaced and falls by the same). `level - 1` is what the buffer
    carries as `rise`, negative on a pop. Sums on the GPU and no readback,
    as the projection's mean is found (`divTiles`), in place of the buffer a
    plate's cells wide the band needed, its atomics, and a second pass over
    the dye to fold it back.

    What this does not draw, said plainly (PLAN 38h-16v, 38h-16w, 38h-16x):
    it is the quasi-static limit. The level is taken to have evened out
    within the step, so the wave that carries it is not seen, and neither is
    the inrush that closes a popped hole over a few hundredths of a second:
    the hole is full on the step the air leaves. `fill` is the plate's mean
    displaced dye, not the dye that was a cell ahead of this bubble, so two
    bubbles drifting through different colours at once share their wakes'
    colour. `level` is held to 2 (a step cannot more than double the layer),
    a channel with no dye left outside the bubbles has nowhere to put its
    displaced dye, which is then lost, and a hole none of whose eight rays
    finds liquid (a plate that is all air) fills with nothing.

    What "lost" and "gained" count (PLAN 38h-16ag). They were the air's whole
    change of share this step, and that was once too many: the projection
    had already given the arriving air a source, so the flow had carried
    most of that liquid, and its dye, out from under the air before this
    stage lifted it again. A growing bubble added 0.57% to the plate's dye
    by it. Both are now read from `airLevels` (airLevels.ts): the liquid left
    standing in the cell once the flow's faces are summed, and the liquid
    that should stand there, so this stage tops up only what the flow left
    undone. On a step the flow did not push (the last bubble's pop, or a
    frame before the face kernels are built) the first is the liquid of the
    step before and the arithmetic above is what it always was. The dye's
    crossing itself keeps its total by moving amounts through faces
    (`airGiveKept`, `bodyAdvectAir`), as do the poured liquids and the
    chemistry; all of them now meet this stage (`runAirExclude`,
    fluid/airCarry.ts), reusing `airLevels`' buffer, so none stays under
    the air or leaves a hole when a bubble pops (PLAN 38h-16aq, 38h-16aj).

    The dye is a half float on an adapter without float32-filterable
    (`dyeFormat`, fluid/core.ts), whose steps are a 1024th to a 2048th of the
    value: a rise of a few parts in ten thousand would round away in every
    cell and the displaced dye would be deleted again, silently. So there
    (`A.a.y` = 1) each changed channel is rounded to the half below or above
    at random with the chance of its remainder (`heatRoundSeed`,
    ../halfStore.ts, as the decay does for heat), which keeps the total in
    expectation; a channel this pass did not change is stored as it was read.

    `A.a.x` is `bubbleClear`: 1 is the physical answer, and lower keeps some
    of the old shading for a look that wants it.
  */
  airLiftTiles: `${HEAD}
${AIR_SHARE}
@group(0) @binding(2) var dye: texture_2d<f32>;
@group(0) @binding(3) var<storage, read> wet: array<vec2f>;
@group(0) @binding(4) var<storage, read_write> lift: array<vec4f>;
const TILE = 64u;
var<workgroup> tMoved: array<vec4f, 64>;
var<workgroup> tLeak: array<vec4f, 64>;
var<workgroup> tStayed: array<vec4f, 64>;
var<workgroup> tShare: array<vec4f, 64>;
var<workgroup> tPop: array<vec4f, 64>;
@compute @workgroup_size(64)
fn main(@builtin(global_invocation_id) gid: vec3u, @builtin(local_invocation_id) lid: vec3u,
        @builtin(workgroup_id) wid: vec3u, @builtin(num_workgroups) groups: vec3u) {
  let n = u32(S.n);
  let total = n * n;
  let stride = TILE * groups.x;
  var moved = vec4f(0.0);
  var leak = vec4f(0.0);
  var stayed = vec4f(0.0);
  var share = vec4f(0.0);
  var pop = vec4f(0.0);
  var i = gid.x;
  loop {
    if (i >= total) { break; }
    let p = vec2i(i32(i % n), i32(i / n));
    let lWas = wet[i].x;
    let lNow = wet[i].y;
    let here = airDye(textureLoad(dye, p, 0));
    let stay = here * airKeep(lNow, lWas);
    stayed += stay;
    if (lNow < lWas) { moved += here - stay; } else { leak += here - stay; }
    share += vec4f(max(lWas - lNow, 0.0), max(lNow - lWas, 0.0), 0.0, 0.0);
    if (lNow > lWas) { pop += airRing(p, i32(n), here, lWas) * (lNow - lWas); }
    i += stride;
  }
  tMoved[lid.x] = moved;
  tLeak[lid.x] = leak;
  tStayed[lid.x] = stayed;
  tShare[lid.x] = share;
  tPop[lid.x] = pop;
  workgroupBarrier();
  var s = TILE / 2u;
  loop {
    if (s == 0u) { break; }
    if (lid.x < s) {
      tMoved[lid.x] += tMoved[lid.x + s];
      tLeak[lid.x] += tLeak[lid.x + s];
      tStayed[lid.x] += tStayed[lid.x + s];
      tShare[lid.x] += tShare[lid.x + s];
      tPop[lid.x] += tPop[lid.x + s];
    }
    workgroupBarrier();
    s = s / 2u;
  }
  if (lid.x == 0u) {
    let at = wid.x * 5u;
    lift[at] = tMoved[0];
    lift[at + 1u] = tLeak[0];
    lift[at + 2u] = tStayed[0];
    lift[at + 3u] = tShare[0];
    lift[at + 4u] = tPop[0];
  }
}`,

  /*
    The tiles' partials into the step's three numbers, `rise` (the level
    less one), `fill` and `hole` (above), written after the partials where
    `airExclude` reads them.
    A.a.x = how many groups of partials. A volume under a billionth of a cell
    for each cell of the plate is no bubble moving, only the divisor to keep
    off zero.
  */
  airLiftFold: `${HEAD}
@group(0) @binding(2) var<storage, read_write> lift: array<vec4f>;
const TILE = 64u;
var<workgroup> tMoved: array<vec4f, 64>;
var<workgroup> tLeak: array<vec4f, 64>;
var<workgroup> tStayed: array<vec4f, 64>;
var<workgroup> tShare: array<vec4f, 64>;
var<workgroup> tPop: array<vec4f, 64>;
@compute @workgroup_size(64)
fn main(@builtin(local_invocation_id) lid: vec3u) {
  let count = u32(A.a.x);
  var moved = vec4f(0.0);
  var leak = vec4f(0.0);
  var stayed = vec4f(0.0);
  var share = vec4f(0.0);
  var pop = vec4f(0.0);
  var i = lid.x;
  loop {
    if (i >= count) { break; }
    moved += lift[i * 5u];
    leak += lift[i * 5u + 1u];
    stayed += lift[i * 5u + 2u];
    share += lift[i * 5u + 3u];
    pop += lift[i * 5u + 4u];
    i += TILE;
  }
  tMoved[lid.x] = moved;
  tLeak[lid.x] = leak;
  tStayed[lid.x] = stayed;
  tShare[lid.x] = share;
  tPop[lid.x] = pop;
  workgroupBarrier();
  var s = TILE / 2u;
  loop {
    if (s == 0u) { break; }
    if (lid.x < s) {
      tMoved[lid.x] += tMoved[lid.x + s];
      tLeak[lid.x] += tLeak[lid.x + s];
      tStayed[lid.x] += tStayed[lid.x + s];
      tShare[lid.x] += tShare[lid.x + s];
      tPop[lid.x] += tPop[lid.x + s];
    }
    workgroupBarrier();
    s = s / 2u;
  }
  if (lid.x == 0u) {
    let lost = tShare[0].x;
    let gained = tShare[0].y;
    let most = max(lost, gained);
    let some = most > 1e-9 * S.n * S.n;
    let back = select(0.0, gained / most, some);
    let short = select(0.0, 1.0 - lost / gained, some && gained > lost);
    let owed = tMoved[0] * (1.0 - back) + tLeak[0];
    let drawn = tPop[0] * short;
    let pool = tStayed[0] + drawn;
    let level = select(vec4f(1.0), min((tStayed[0] + owed) / max(pool, vec4f(1e-6)), vec4f(2.0)), pool > vec4f(1e-6));
    lift[count * 5u] = level - vec4f(1.0);
    lift[count * 5u + 1u] = select(vec4f(0.0), tMoved[0] / most, some);
    lift[count * 5u + 2u] = level * short;
  }
}`,

  airExclude: `${HEAD}
${AIR_SHARE}
${HEAT_ROUND_WGSL}
@group(0) @binding(2) var dye: texture_2d<f32>;
@group(0) @binding(3) var<storage, read> wet: array<vec2f>;
@group(0) @binding(4) var dst: texture_storage_2d<DYE_FORMAT, write>;
@group(0) @binding(5) var<storage, read> lift: array<vec4f>;

${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let lWas = wet[p.x + p.y * i32(S.n)].x;
  let lNow = wet[p.x + p.y * i32(S.n)].y;
  let here = airDye(textureLoad(dye, p, 0));
  let stay = here * airKeep(lNow, lWas);
  let rise = lift[${AIR_LIFT_GROUPS * 5}];
  let fill = lift[${AIR_LIFT_GROUPS * 5 + 1}];
  let hole = lift[${AIR_LIFT_GROUPS * 5 + 2}];
  let gain = max(lNow - lWas, 0.0);
  var out = stay + stay * rise + fill * gain;
  if (gain > 0.0 && max(max(hole.x, hole.y), max(hole.z, hole.w)) > 0.0) {
    out += airRing(p, i32(S.n), here, lWas) * gain * hole;
  }
  if (A.a.y > 0.5) {
    let seed = bitcast<u32>(S.time);
    for (var c = 0u; c < 4u; c++) {
      if (out[c] != here[c]) { out[c] = heatRoundSeed(out[c], p, seed ^ ((c + 1u) * 0x9e3779b9u)); }
    }
  }
  textureStore(dst, p, out);
}`,
};
