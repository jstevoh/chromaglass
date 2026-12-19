/**
 * The gap between the two glasses: its shape, its rest, and how a press closes
 * it as a squeeze film, with the air it shuts out.
 *
 * Kernels moved here from `wgsl/fluid.ts` as they were (PLAN 19ai-6); that file's
 * header says what the WGSL port changes everywhere, and `KERNELS` there is still
 * the one table every pass is asked for by name.
 */

import { HEAD, PACKED, PACKED_BILERP, W } from './shared';
import { STEFAN_FILM } from '../../fluid/constants';
import { DISH_GAP_RANGE, DISH_REST_GAP } from '../../../lib/turntable';

/* The gap field's rest number and its floor and ceiling, in gap units (lib/turntable.ts, PLAN 38r): one source for every kernel here. */
const GAP_REST = DISH_REST_GAP;
const GAP_FLOOR = DISH_GAP_RANGE[0];
const GAP_TOP = DISH_GAP_RANGE[1];

export const GAP_KERNELS: Record<string, string> = {
  // The plate gap and its rate of change. A.a.x is 1 when there is a delta to fold in.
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
  let was = clamp(A.a.z - ${GAP_REST} * A.a.x * k, ${GAP_FLOOR}, ${GAP_TOP});
  let now = clamp(A.a.w - ${GAP_REST} * A.a.y * k, ${GAP_FLOOR}, ${GAP_TOP});
  let s = textureLoad(src, vec2i(id.xy), 0);
  textureStore(dst, vec2i(id.xy), vec4f(clamp(s.r + (now - was), ${GAP_FLOOR}, ${GAP_TOP}), s.g, s.b, s.a));
}`,

  gapRest: `${HEAD}
@group(0) @binding(2) var dst: texture_storage_2d<rgba32float, write>;
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let d = uvOf(id) - vec2f(0.5);
  let r2 = clamp(dot(d, d) * 4.0, 0.0, 1.0);
  // Negated, because the sign was the other way round to every description
  // of it. types.ts and the two notes above all say the same thing — below
  // zero the glasses touch in the middle and open toward the rim, above zero
  // the rim is the tight part and the liquid pools in the centre — and the
  // formula did the opposite at both ends. Nothing could tell: the dome fed
  // the squeeze film and no look sets it, and depth did not reach the flow
  // until depth became a mobility on the transport, so the shape has
  // never been visible.
  let rest = clamp(S.cover - ${GAP_REST} * S.plateCurve * (r2 - 0.5) * 2.0, ${GAP_FLOOR}, ${GAP_TOP});
  textureStore(dst, vec2i(id.xy), vec4f(rest, 0.0, 0.0, 0.0));
}`,

  squeezeUpdate: `${HEAD}
@group(0) @binding(2) var sq: texture_2d<f32>;
@group(0) @binding(3) var addT: texture_2d<f32>;
@group(0) @binding(4) var sheetT: texture_2d<f32>;
@group(0) @binding(5) var dst: texture_storage_2d<rgba32float, write>;
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let s = textureLoad(sq, vec2i(id.xy), 0);
  // Where this cell sits on the plate: 0 in the middle, 1 at the rim.
  let d = uvOf(id) - vec2f(0.5);
  let r2 = clamp(dot(d, d) * 4.0, 0.0, 1.0);
  // The dome the two glasses leave when nothing is pressing on them.
  let rest = clamp(S.cover - ${GAP_REST} * S.plateCurve * (r2 - 0.5) * 2.0, ${GAP_FLOOR}, ${GAP_TOP});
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
        A press closes the film as a squeeze film under a load does, on every
        plate (PLAN 38w-19e): the liquid has to leave through the gap it is
        closing, whose resistance goes as 1/h³ (Reynolds; Stefan's law for two
        plates, F = 3πμR⁴ḣ / 2h³), so under a steady hand the glass comes
        down fast and slows as the film thins, dh/dt = −a (h/h₀)³, never quite
        reaching the floor. \`dg\` is the hand's rate at the cover gap h₀ =
        S.cover, as the Press lays it; integrated exactly over the step, 1/h²
        grows by 2a/h₀³. Gated on the thin gap before, the old plate laid a
        straight subtraction: the interior hit the floor in eight steps, while
        the two bilinearly upsampled cells at the press's rim stayed off the
        floor and went on closing at a constant −0.098 a second at 240 held
        steps and −0.093 at 360 (0.95 of it) on flat, 0.2 and 0.6 domes alike
        (npm run heldpress). Using S.cover rather than the dome's local rest
        gap keeps the palm's load independent of the glass curvature, so the
        press still reaches the floor under the old plate's spring on a 0.6
        dome (0.0050 against 0.0064 when divided by rest³). On a thin gap,
        laid as a straight subtraction the Press's bowl took the film from
        rest to the floor in one step, and the liquid it pushed out crossed
        75 cells of a 384² solver in that step, past anything the dye's carry
        can follow (npm run presslift). The rate's other factors, the palm's
        size and the liquid's viscosity, stay in the hand's own number: a
        thicker liquid does not yet press slower.
      */
      if (dg < 0.0) {
        let h0 = max(S.cover, ${GAP_FLOOR});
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
  if (A.a.z > 0.5) {
    let dw = textureLoad(sheetT, vec2i(id.xy), 0).r;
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

    Where the rhythm sheet lays its change too: the sheet takes the same
    law cell by cell on the dent it holds and on its own solve
    (lib/sheet.ts step, on the one STEFAN_FILM), so the gap here stays
    rest less the sheet's dent. Skipped here instead, with the sheet on one
    plain share everywhere, a hand's press beside a kick lost 27% of its
    memory (every cell carries a little of the sheet, a sum of sines); with
    the suction here and the plain share there, the gap and the sheet's
    dent parted by 7% of a dent (npm run sheet).
  */
  var spring = S.gapSpring;
  if (A.a.y > 0.5) {
    let x = clamp(gap / max(rest, 0.004), 0.0, 2.0) / ${STEFAN_FILM.toFixed(3)};
    spring = 1.0 - pow(clamp(1.0 - S.gapSpring, 0.0, 1.0), x * x * x);
  }
  let g3 = gap + (rest - gap) * spring;
  dhdt += (g3 - gap) / max(S.dt, 0.0001);
  let out = vec4f(g3, dhdt, dhdt - sheetRate, owed * (1.0 - spring));
  textureStore(dst, vec2i(id.xy), select(vec4f(rest, 0.0, 0.0, 0.0), out, finite2(out.xy) && finite2(out.zw)));
}`,

  /*
    The squeeze film's pressure, as red-black Gauss-Seidel on packed planes.

    Hele-Shaw is the same Poisson operator as the projection, in the same
    Neumann box — only the source differs — so it gets the same treatment,
    and for the same reasons. Ten Jacobi passes ping-ponging two textures
    become five sweeps updating one buffer in place: half the arithmetic for
    about the same convergence, and the buffer's two colour planes keep each
    sweep's writes contiguous rather than spread across every other word.

    It warm-starts. The Jacobi did too — it never cleared between steps, it
    ping-ponged onward from wherever the last step left off — and in-place
    sweeps carry that on for free with no swap.

    The source is negated where the projection's is added, which is the only
    line here that is not the projection.
  */
  squeezeRedBlack: `${HEAD}
@group(0) @binding(2) var sq: texture_2d<f32>;
@group(0) @binding(3) var<storage, read_write> pr: array<f32>;
${PACKED}
@compute @workgroup_size(64)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let n = i32(S.n);
  let half = n / 2;
  let i = i32(id.x);
  if (i >= n * half) { return; }
  let parity = i32(A.a.x);
  let y = i / half;
  let x = 2 * (i % half) + ((y + parity) & 1);
  let sv = textureLoad(sq, vec2i(x, y), 0);
  let h = sv.r;
  let src = clamp(12.0 * S.visc * sv.g / (h * h * h), -100.0, 100.0);
  let s = packedAt(x - 1, y, n) + packedAt(x + 1, y, n) + packedAt(x, y - 1, n) + packedAt(x, y + 1, n);
  let pNew = (s - src) * 0.25;
  pr[parity * n * half + i] = select(0.0, pNew, finite1(pNew));
}`,

  /*
    The squeeze film's push on the liquid, from the pressure the sweeps wrote.
    Only the old plate (Thin Gap off) gets here: the Thin Gap returns before
    the sweeps and carries the film in its own solve.

    It was Darcy's law, u = -(h^2 / 12 nu) grad p, added to the velocity every
    step. Darcy is not a push but the speed a film settles at once the walls'
    friction (12 nu / h^2) has eaten the push: an answer for a liquid that
    feels the walls. The old plate's liquid does not feel them, so the flow
    was laid on again each step and nothing took it back. On a flat plate
    that did no lasting harm, because a gradient is all the projection
    removes, and h^2 grad p under a round press is one (h and p both vary
    with the radius alone). On a dome it is not: the gap varies with the
    plate's radius and the pressure with the press's, so h^2 grad p has a
    curl, grad(h^2) x grad p, and that swirl survived every projection and
    piled up. A held press on a 0.2 dome never came to rest: its far-plate
    speed went 2.7e-4, 2.6e-4, 3.6e-4, 4.6e-4, 5.3e-4 over the hold, where
    the flat plate fell to 4.5e-5 (npm run heldpress, 38w-19). What fed it
    was the two cells at the press's rim that keep closing slowly while the
    hand holds; any steady squeeze would have done the same.

    A liquid with no friction against the walls takes a pressure as Newton
    says, as a push along -grad p, the same everywhere for the same gradient.
    So the weight is now one number for the whole plate, the Darcy weight at
    the plate's rest gap (the cover), which keeps the push the size it was
    on the flat plate it was tuned on. A pure gradient the projection meets
    exactly: what the squeeze lastingly does to the liquid is the mass it
    lays in the projection's source (pressure.ts), which is where Hele-Shaw
    says it belongs. With the same hold, the 0.2 dome's far speed falls
    3.1e-4, 1.7e-4, 9.6e-5, 5.6e-5, 3.8e-5 and a 0.6 dome's 6.9e-4 ... 3.7e-5,
    like flat.

    Not done: solving the film as the real Reynolds equation, div(h^3 grad p)
    = 12 nu dh/dt, which a first try did. It cut the 0.2 dome's rise threefold
    and left the 0.6 dome rising: the pressure was never the fault, its
    curl-carrying push was. Darcy's h^2 belongs where the walls' friction is
    modelled, which is the Thin Gap's own solve.
  */
  squeezeVelBuf: `${HEAD}
@group(0) @binding(2) var vel: texture_2d<f32>;
@group(0) @binding(3) var sq: texture_2d<f32>;
@group(0) @binding(4) var dst: texture_storage_2d<rgba16float, write>;
@group(0) @binding(5) var<storage, read> pr: array<f32>;
${PACKED}${PACKED_BILERP}
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let uv = uvOf(id);
  let v = textureLoad(vel, p, 0);
  let e = vec2f(1.0 / S.l, 0.0);
  let gx = (packedBilerp(uv + e, S.n) - packedBilerp(uv - e, S.n)) * 0.5;
  let gy = (packedBilerp(uv + e.yx, S.n) - packedBilerp(uv - e.yx, S.n)) * 0.5;
  let coeff = -(S.cover * S.cover) / (12.0 * S.visc);
  textureStore(dst, p, safeVel(vec4f(v.xy + coeff * vec2f(gx, gy), v.z, v.w)));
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
    Where air is, dye is not (H6 · A).

    A multiply, and it was a multiply before, and the round trip is the
    lesson. `dye *= 1 - air` empties a bubble perfectly — measured 0.000
    against 1.492 — and destroys what it removes, so a bubble that drifts on
    leaves a scar of clear plate and a plate with bubbles slowly loses its
    colour. The check caught that, so the multiply was replaced by a
    conserving exchange between neighbours, from more air to less.

    That exchange conserves and **cannot empty a bubble**, for a reason that
    is structural rather than a matter of tuning: it is driven by the
    *difference* in air between neighbouring cells, and the inside of a
    bubble is uniformly air, so there is no difference to flow down. The
    radial profile says it exactly. With the air at 1.00 in the middle of a
    bubble, the dye there measured **0.990** of what the same plate had with
    no bubble on it — untouched — while the rim, where the gradient is, sat
    at 0.85. A hole with its middle intact is not a hole.

    Three things were tried before believing that. A velocity down the air
    gradient does nothing at all, because a gradient field is precisely what
    the pressure projection removes. A source in the divergence the
    projection solves does reach the flow and still leaves the middle: the
    velocity of a radially symmetric source is zero at its centre, and the
    dye's advection is semi-Lagrangian, which transports a value along a
    characteristic and has no term to dilute it — so the centre cell
    backtraces onto itself and keeps its dye for ever. Blurring the air
    field to manufacture a slope made it worse.

    So: the multiply, which needs no transport and therefore reaches the
    middle, and the dye it displaces is kept by the plate's own budget
    servo rather than here — see `evapFactor` in `LiquidVisualizer`. The
    conservation is global rather than at the rim; a rim ring of real
    displaced dye is written up in `bubbles-plan.md` as what is left.

    `A.a.x` is `bubbleClear`: 1 is the physical answer, and lower keeps some
    of the old shading for a look that wants it.
  */
  airExclude: `${HEAD}
@group(0) @binding(2) var dye: texture_2d<f32>;
@group(0) @binding(3) var air: texture_2d<f32>;
@group(0) @binding(4) var dst: texture_storage_2d<DYE_FORMAT, write>;

${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let a = clamp(textureLoad(air, p, 0).r, 0.0, 1.0);
  let here = textureLoad(dye, p, 0);
  let keep = 1.0 - clamp(A.a.x, 0.0, 1.0) * a;
  textureStore(dst, p, max(here * keep, vec4f(0.0)));
}`,
};
