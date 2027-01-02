/**
 * Walking drops worked out a second way, for `npm run walkers` (PLAN
 * 34a-22-pilotwave). Plain numbers on the processor, none of the app's code:
 * the laws from the papers written again, in the waves themselves.
 *
 * The app keeps its wave on a grid, splits each step into the wave's part
 * and the rest, and steps 120 times a second. Here every standing wave of a
 * square dish is one pair of numbers with its own exact solution, the drops'
 * dents are fed into it as they fall (three Gauss points a step), a drop
 * feels the slope as the sum over those waves at its exact place, and the
 * steps are four times as fine, where halving them again moves a drop by
 * under two hundredths of a millimetre in
 * a second and a quarter. There is no grid for a drop to feel, and nothing nonlinear:
 * the waves a drop makes below the threshold are a few hundredths of a
 * millimetre on three.
 *
 * In the slow amplitude Z = u + i v (the surface is u cos wt - v sin wt):
 *   du/dt = (f - c) u - D v + sin(a) S     f the pump, a k tanh(kh) / 4w
 *   dv/dt = D u - (f + c) v + cos(a) S     c the damping, D the detuning
 * with S = m g k tanh(kh) / (rho w) a landing's dent in each wave (Lamb §228),
 * and the drop
 *   x'' = -g grad(u cos a - v sin a) - drag x'
 * (Oza, Rosales and Bush, J. Fluid Mech. 737, 552, 2013; the drag from
 * Moláček and Bush, 727, 612, 2013).
 */
const G = 9.81, AIR = 1.84e-5, TAU = 2 * Math.PI;
const GAUSS = [[0.5 - Math.sqrt(0.15), 5 / 18], [0.5, 8 / 18], [0.5 + Math.sqrt(0.15), 5 / 18]];

/** The dish's numbers at a shaking of `hz`: the Faraday wave's k, the threshold (m/s²) and the damping of a wave. */
export function dish({ hz, nu, sigma, rho, h }) {
  const omega = (k) => Math.sqrt((G * k + sigma / rho * k ** 3) * Math.tanh(k * h));
  const damp = (k) => 2 * nu * k * k + k * Math.sqrt(nu * omega(k) / 2) / Math.sinh(Math.min(80, 2 * k * h));
  let lo = 1, hi = 1e5;
  for (let i = 0; i < 100; i++) { const m = Math.sqrt(lo * hi); if (omega(m) < Math.PI * hz) lo = m; else hi = m; }
  return { omega, damp, k: lo, threshold: 4 * damp(lo) * omega(lo) / (lo * Math.tanh(lo * h)) };
}

/**
 * `drops` ({x, y, vx, vy}, metres) walk for `seconds` on a square dish `side`
 * wide, shaken at `share` of its threshold. They are moved in place. Returns
 * their places and speeds every `every` seconds, and the surface's two
 * amplitudes at any place at the end.
 */
export function walk({ hz, nu, sigma, rho, h, R, sin2, skid, share, side, cells, seconds, drops, every = seconds, dt = 1 / 480 }) {
  const D = dish({ hz, nu, sigma, rho, h }), half = Math.PI * hz, accel = share * D.threshold;
  const mass = 4 / 3 * Math.PI * R ** 3 * rho, drag = skid * G * Math.sqrt(rho * R / sigma) + 6 * Math.PI * AIR * R / mass;
  const th = Math.asin(sin2) / 2, sa = Math.sin(th), ca = Math.cos(th);
  const wide = Math.max(R, 0.9 * side / cells), top = Math.floor(cells / 3), W = [];
  for (let y = 0; y <= top; y++) for (let x = -top; x <= top; x++) {
    if (y === 0 && x <= 0) continue;
    const kx = TAU * x / side, ky = TAU * y / side, k = Math.hypot(kx, ky);
    if (k > 5 * D.k) continue; // stopped at 3 a walker came out a tenth faster; 9 is the same as 5 to a hundredth of a mm/s
    const w = D.omega(k), c = D.damp(k), d = w - half, f = accel * k * Math.tanh(k * h) / (4 * w), q2 = f * f - d * d, q = Math.sqrt(Math.abs(q2));
    const grow = (t) => { const e = Math.exp(-c * t); return q * t < 1e-4 ? [e, e * t] : q2 > 0 ? [e * Math.cosh(q * t), e * Math.sinh(q * t) / q] : [e * Math.cos(q * t), e * Math.sin(q * t) / q]; };
    const [c0, s1] = grow(dt);
    let A = 0, B = 0;
    for (const [at, share] of GAUSS) { const [p, r] = grow(dt * (1 - at)); A += share * dt * p; B += share * dt * r; }
    const press = Math.exp(-0.5 * (k * wide) ** 2), S = mass * G * k * Math.tanh(k * h) / (rho * w) * press / side ** 2;
    W.push({ kx, ky, d, f, c0, s1, A, B, S, press });
  }
  const n = W.length, ur = new Float64Array(n), ui = new Float64Array(n), vr = new Float64Array(n), vi = new Float64Array(n), out = [];
  for (let t = 1; t <= Math.round(seconds / dt); t++) {
    for (const p of drops) {
      let ax = 0, ay = 0;
      for (let i = 0; i < n; i++) {
        const o = W[i], a = o.kx * p.x + o.ky * p.y;
        const s = -2 * o.press * ((ca * ur[i] - sa * vr[i]) * Math.sin(a) + (ca * ui[i] - sa * vi[i]) * Math.cos(a));
        ax -= G * s * o.kx; ay -= G * s * o.ky;
      }
      p.ax = ax; p.ay = ay;
    }
    const e = Math.exp(-drag * dt);
    for (const p of drops) {
      p.vx = p.vx * e + p.ax * (1 - e) / drag; p.vy = p.vy * e + p.ay * (1 - e) / drag;
      p.x += p.vx * dt; p.y += p.vy * dt;
    }
    for (let i = 0; i < n; i++) {
      const o = W[i];
      let sr = 0, si = 0;
      for (const p of drops) { const a = o.kx * (p.x - 0.5 * dt * p.vx) + o.ky * (p.y - 0.5 * dt * p.vy); sr += Math.cos(a); si -= Math.sin(a); }
      const step = (u, v, N) => {
        const Nu = N * sa, Nv = N * ca;
        return [o.c0 * u + o.s1 * (o.f * u - o.d * v) + o.A * Nu + o.B * (o.f * Nu - o.d * Nv), o.c0 * v + o.s1 * (o.d * u - o.f * v) + o.A * Nv + o.B * (o.d * Nu - o.f * Nv)];
      };
      [ur[i], vr[i]] = step(ur[i], vr[i], o.S * sr);
      [ui[i], vi[i]] = step(ui[i], vi[i], o.S * si);
    }
    if (t % Math.round(every / dt) === 0) out.push(drops.map((p) => ({ x: p.x, y: p.y, speed: Math.hypot(p.vx, p.vy) })));
  }
  const at = (x, y) => {
    let u = 0, v = 0;
    for (let i = 0; i < n; i++) { const a = W[i].kx * x + W[i].ky * y, c = 2 * Math.cos(a), s = 2 * Math.sin(a); u += ur[i] * c - ui[i] * s; v += vr[i] * c - vi[i] * s; }
    return [u, v];
  };
  return { out, at, threshold: D.threshold / G, wave: TAU / D.k, forget: 1 / D.damp(D.k) };
}
