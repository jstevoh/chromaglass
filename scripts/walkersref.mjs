/**
 * Walking drops worked out two more ways, for `npm run walkers` (PLAN
 * 34a-22-pilotwave). Plain numbers on the processor, none of the app's code.
 *
 * `bounce` is the experiment as it is, with nothing averaged and no slow
 * amplitude. Every standing wave of a square dish is a swing whose stiffness
 * the shaking changes at every instant,
 *    y'' + 2c y' + (w^2 + k tanh(kh) A sin(2 w0 t)) y = 0,
 * carried over one bounce by its own exact 2 by 2 matrix (Runge-Kutta, 80 or
 * more steps a bounce). Each landing kicks every wave by -(k tanh kh / rho) P,
 * P = m g T (Lamb §228), takes the slope of the height it lands on, and loses
 * what the experiments say it loses along the surface; between landings the
 * drop flies straight. This is what the app is a quick way to.
 *
 * `walk` is the app's own law written again: the landings a steady stream,
 * the wave in its slow amplitude Z = u + i v (the surface is u cos wt - v sin
 * wt), each wave one pair of numbers with its exact solution, the dents fed in
 * at three Gauss points a step, and no grid and nothing nonlinear. Held
 * tightly against the app, it says the kernels do what the law says; held
 * against `bounce`, it says what the law leaves out.
 *    du/dt = (f - c) u - D v + S su     f the pump, a k tanh(kh) / 4 w0
 *    dv/dt = D u - (f + c) v + S sv     c the damping, D the detuning
 *    D = w - w0 + 3 f^2 / 4 w0 - c^2 / 2 w0,  S = m g k tanh(kh) / (rho w0)
 *    x'' = -g grad(ru u - rv v) - drag x'
 * (Oza, Rosales and Bush, J. Fluid Mech. 737, 552, 2013; the drag from
 * Moláček and Bush, 727, 612, 2013; su, sv, ru, rv: `landing`.)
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

/** What a landing leaves in (u, v) and reads from them: the height unmoved by a kick and its speed changed, with the pump's third harmonic in both. Solved as two equations in two unknowns. */
function landing(D, w, accel, sin2, h) {
  const a = Math.asin(sin2) / 2, c = D.damp(D.k), f = accel * D.k * Math.tanh(D.k * h) / (4 * w), off = (0.75 * f * f - 0.5 * c * c) / w;
  // y = u U(t) + v V(t); its speed also from how fast u and v change, by their own law.
  const U = Math.cos(a) + f / (4 * w) * Math.sin(3 * a), V = -Math.sin(a) + f / (4 * w) * Math.cos(3 * a);
  const dU = -w * Math.sin(a) + 0.75 * f * Math.cos(3 * a) + (f - c) * Math.cos(a) - off * Math.sin(a);
  const dV = -w * Math.cos(a) - 0.75 * f * Math.sin(3 * a) - off * Math.cos(a) + (f + c) * Math.sin(a);
  const det = U * dV - V * dU; // [U V; dU dV] (su, sv) = (0, -w)
  return { su: V * w / det, sv: -U * w / det, ru: U, rv: -V };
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
  const { su, sv, ru, rv } = landing(D, half, accel, sin2, h), old = 1 / hz; // half a bounce
  const wide = Math.max(R, 0.9 * side / cells), top = Math.floor(cells / 3), W = [];
  for (let y = 0; y <= top; y++) for (let x = -top; x <= top; x++) {
    if (y === 0 && x <= 0) continue;
    const kx = TAU * x / side, ky = TAU * y / side, k = Math.hypot(kx, ky);
    if (k > 5 * D.k) continue; // stopped at 3 a walker came out a tenth faster; 9 is the same as 5 to a hundredth of a mm/s
    const w = D.omega(k), c = D.damp(k), f = accel * k * Math.tanh(k * h) / (4 * half), d = w - half + (0.75 * f * f - 0.5 * c * c) / half, q2 = f * f - d * d, q = Math.sqrt(Math.abs(q2));
    const grow = (t) => { const e = Math.exp(-c * t); return q * t < 1e-4 ? [e, e * t] : q2 > 0 ? [e * Math.cosh(q * t), e * Math.sinh(q * t) / q] : [e * Math.cos(q * t), e * Math.sin(q * t) / q]; };
    const [c0, s1] = grow(dt);
    let A = 0, B = 0;
    for (const [at, share] of GAUSS) { const [p, r] = grow(dt * (1 - at)); A += share * dt * p; B += share * dt * r; }
    const press = Math.exp(-0.5 * (k * wide) ** 2), S = mass * G * k * Math.tanh(k * h) / (rho * half) * press / side ** 2, [a0, a1] = grow(old);
    // The dent as it is half a bounce after the landing.
    W.push({ kx, ky, d, f, c0, s1, A, B, S, press, su: a0 * su + a1 * (f * su - d * sv), sv: a0 * sv + a1 * (d * su - f * sv) });
  }
  const n = W.length, ur = new Float64Array(n), ui = new Float64Array(n), vr = new Float64Array(n), vi = new Float64Array(n), out = [];
  for (let t = 1; t <= Math.round(seconds / dt); t++) {
    for (const p of drops) {
      let ax = 0, ay = 0;
      for (let i = 0; i < n; i++) {
        const o = W[i], a = o.kx * p.x + o.ky * p.y;
        const s = -2 * o.press * ((ru * ur[i] - rv * vr[i]) * Math.sin(a) + (ru * ui[i] - rv * vi[i]) * Math.cos(a));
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
      for (const p of drops) { const a = o.kx * (p.x - (0.5 * dt + old) * p.vx) + o.ky * (p.y - (0.5 * dt + old) * p.vy); sr += Math.cos(a); si -= Math.sin(a); }
      const step = (u, v, N) => {
        const Nu = N * o.su, Nv = N * o.sv;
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

/** One wave over one bounce from the time `t0`: (height, speed / w0) to the same, [height from height, speed from height, height from speed, speed from speed]. */
function turn(D, k, h, accel, half, t0) {
  const c = D.damp(k), w2 = D.omega(k) ** 2, q = k * Math.tanh(k * h) * accel, n = 2 * Math.ceil(40 * Math.max(1, D.omega(k) / half)), dt = TAU / half / n;
  const pull = (t, y, v) => -2 * c * v - (w2 + q * Math.sin(2 * half * t)) * y;
  return [[1, 0], [0, half]].flatMap(([y, v]) => {
    for (let i = 0; i < n; i++) {
      const t = t0 + i * dt, a1 = pull(t, y, v), v2 = v + dt / 2 * a1, a2 = pull(t + dt / 2, y + dt / 2 * v, v2), v3 = v + dt / 2 * a2, a3 = pull(t + dt / 2, y + dt / 2 * v2, v3), v4 = v + dt * a3, a4 = pull(t + dt, y + dt * v3, v4);
      y += dt / 6 * (v + 2 * v2 + 2 * v3 + v4); v += dt / 6 * (a1 + 2 * a2 + 2 * a3 + a4);
    }
    return [y, v / half];
  });
}

/** The threshold (m/s²) of the exact equation: the least shaking at which some wave comes back from a bounce no smaller. */
export function edge({ hz, nu, sigma, rho, h }) {
  const D = dish({ hz, nu, sigma, rho, h }), half = Math.PI * hz;
  const grows = (accel) => {
    for (let x = 0.88; x < 1.06; x += 0.01) {
      const [a, b, c, d] = turn(D, x * D.k, h, accel, half, 0), t = (a + d) / 2, det = a * d - b * c;
      if ((t * t > det ? Math.abs(t) + Math.sqrt(t * t - det) : Math.sqrt(det)) >= 1) return true;
    }
    return false;
  };
  let lo = 0.5 * D.threshold, hi = 2 * D.threshold;
  for (let i = 0; i < 20; i++) { const m = (lo + hi) / 2; if (grows(m)) hi = m; else lo = m; }
  return hi;
}

/** `walk`'s drops, landing by landing on the exact waves, shaken at `accel` (m/s²). Returns their places and speeds every `every` seconds. */
export function bounce({ hz, nu, sigma, rho, h, R, sin2, skid, accel, side, cells, seconds, drops, every = seconds }) {
  const D = dish({ hz, nu, sigma, rho, h }), half = Math.PI * hz, T = 2 / hz, t0 = Math.asin(sin2) / 2 / half;
  const mass = 4 / 3 * Math.PI * R ** 3 * rho, air = 6 * Math.PI * AIR * R / mass, rub = skid * G * Math.sqrt(rho * R / sigma);
  const wide = Math.max(R, 0.9 * side / cells), top = Math.floor(cells / 3), turns = new Map(), W = [];
  for (let y = 0; y <= top; y++) for (let x = -top; x <= top; x++) {
    if (y === 0 && x <= 0) continue;
    const k = TAU * Math.hypot(x, y) / side, same = x * x + y * y;
    if (k > 5 * D.k) continue;
    if (!turns.has(same)) turns.set(same, turn(D, k, h, accel, half, t0));
    const press = Math.exp(-0.5 * (k * wide) ** 2);
    W.push({ kx: TAU * x / side, ky: TAU * y / side, M: turns.get(same), press, kick: -mass * G * T * k * Math.tanh(k * h) * press / (rho * half * side ** 2) });
  }
  const n = W.length, yr = new Float64Array(n), yi = new Float64Array(n), vr = new Float64Array(n), vi = new Float64Array(n), out = [];
  // A landing takes its share of the speed while the slope pushes; the air takes its own in flight.
  const lost = 1 - Math.exp(-rub * T), left = Math.exp(-air * T), flight = (1 - left) / air;
  for (let b = 1; b <= Math.round(seconds / T); b++) {
    for (const p of drops) {
      p.ax = 0; p.ay = 0;
      for (let i = 0; i < n; i++) { const o = W[i], a = o.kx * p.x + o.ky * p.y, s = 2 * G * o.press * (yr[i] * Math.sin(a) + yi[i] * Math.cos(a)); p.ax += s * o.kx; p.ay += s * o.ky; }
    }
    for (let i = 0; i < n; i++) {
      const { kx, ky, kick, M: [a, b, c, d] } = W[i];
      let sr = vr[i], si = vi[i];
      for (const p of drops) { const at = kx * p.x + ky * p.y; sr += kick * Math.cos(at); si -= kick * Math.sin(at); }
      vr[i] = b * yr[i] + d * sr; yr[i] = a * yr[i] + c * sr;
      vi[i] = b * yi[i] + d * si; yi[i] = a * yi[i] + c * si;
    }
    for (const p of drops) {
      p.vx += lost * (p.ax / rub - p.vx); p.vy += lost * (p.ay / rub - p.vy);
      p.x += p.vx * flight; p.y += p.vy * flight; p.vx *= left; p.vy *= left;
    }
    if (b % Math.round(every / T) === 0) out.push(drops.map((p) => ({ x: p.x, y: p.y, speed: Math.hypot(p.vx, p.vy) })));
  }
  return { out };
}
