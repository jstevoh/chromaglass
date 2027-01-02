/**
 * Deterministic Canvas2D regime-field synthesizer for the Phase-Diagram Explorer
 * (public/explorer.html, PLAN 34a-19).
 *
 * Renders physically grounded visual signatures for all four dimensionless sweeps
 * (chiral capillary edge waves & pearling, Wyart–Cates jammed canyons & polymer
 * webs, magneto-acoustic ferrofluid × Faraday superlattices, and crossed-polarizer
 * Beris–Edwards Q-tensor Schlieren ±1/2 defects & combed Ebru marbling) directly
 * from `(sweepId, u, v, seed, time)` with zero external dependencies.
 */

import { mulberry32, clamp } from './sweeps.js';

const TAU = Math.PI * 2;

function toByte(v) {
  return Math.max(0, Math.min(255, Math.round(v * 255)));
}

function renderChiralCapillary(buf, w, h, u, v, seed, t) {
  const rng = mulberry32((seed * 73856093) ^ Math.round(u * 1000) ^ (Math.round(v * 1000) << 10));
  const odd = v * 2 - 1;
  const absOdd = Math.abs(odd);
  const sign = odd >= 0 ? 1 : -1;
  const count = 4 + Math.round((1 - u) * 5);
  const blobs = [];
  for (let i = 0; i < count; i++) {
    blobs.push({
      x: 0.18 + rng() * 0.64,
      y: 0.18 + rng() * 0.64,
      r: 0.09 + rng() * (0.14 - u * 0.04),
      ph: rng() * TAU,
    });
  }

  for (let py = 0; py < h; py++) {
    const ny = py / h;
    for (let px = 0; px < w; px++) {
      const nx = px / w;
      let phi = 0;
      let gx = 0;
      let gy = 0;
      for (let i = 0; i < blobs.length; i++) {
        const b = blobs[i];
        const dx = nx - b.x;
        const dy = ny - b.y;
        const d2 = dx * dx + dy * dy + 0.0025;
        const g = Math.exp(-d2 / (b.r * b.r));
        phi += g;
        gx += (-2 * dx / (b.r * b.r)) * g;
        gy += (-2 * dy / (b.r * b.r)) * g;
      }
      const grad = Math.hypot(gx, gy);
      const angle = Math.atan2(gy, gx);
      const rim = Math.exp(-((phi - 0.62) * (phi - 0.62)) * 22.0);
      const waveFreq = 5 + Math.round(u * 7);
      const chiralWave = Math.sin(angle * waveFreq * sign - t * (1.4 + absOdd * 2.6) + phi * 4.5);
      const edgeEnergy = rim * (0.35 + 0.65 * (0.5 + 0.5 * chiralWave) * (0.25 + 0.9 * absOdd));
      const pearlCore = absOdd < 0.25 ? Math.pow(clamp(phi * 0.88, 0, 1), 2.1) * (1 - rim * 0.4) : 0;
      const chiralGold = rim * Math.pow(Math.max(0, chiralWave), 3) * absOdd;

      const idx = (py * w + px) * 4;
      const r = 0.025 + edgeEnergy * (0.08 + 0.68 * absOdd * (odd < 0 ? 0.95 : 0.35)) + chiralGold * 0.95 + pearlCore * 0.72;
      const g = 0.045 + edgeEnergy * (0.72 + 0.25 * absOdd) + chiralGold * 0.68 + pearlCore * 0.82;
      const b = 0.065 + edgeEnergy * (0.48 + 0.32 * (1 - absOdd)) + pearlCore * 0.96 + clamp(grad * 0.03, 0, 0.25);
      buf[idx] = toByte(r);
      buf[idx + 1] = toByte(g);
      buf[idx + 2] = toByte(b);
      buf[idx + 3] = 255;
    }
  }
}

function renderJammingViscoelastic(buf, w, h, u, v, seed, t) {
  const rng = mulberry32((seed * 19349663) ^ Math.round(u * 997) ^ (Math.round(v * 991) << 9));
  const ph1 = rng() * TAU;
  const ph2 = rng() * TAU;
  const ph3 = rng() * TAU;
  const k = 4.2 + u * 5.4;

  for (let py = 0; py < h; py++) {
    const ny = py / h - 0.5;
    for (let px = 0; px < w; px++) {
      const nx = px / w - 0.5;
      const rad = Math.hypot(nx, ny);
      const ang = Math.atan2(ny, nx);

      // Viscoelastic stretched strands vs. jammed Faraday canyon ridges
      const s1 = Math.sin((nx * Math.cos(0.4) + ny * Math.sin(0.4)) * k * TAU + Math.sin(ny * 7 + t * 0.6 + ph1) * 1.4);
      const s2 = Math.sin((nx * Math.cos(2.1) + ny * Math.sin(2.1)) * k * TAU + Math.cos(nx * 6 - t * 0.5 + ph2) * 1.4);
      const web = Math.pow(1 - Math.abs(s1), 7) * 0.8 + Math.pow(1 - Math.abs(s2), 7) * 0.7;

      // Wyart-Cates jammed relief
      const f1 = Math.cos(nx * k * 5.2 + ph1 + t * 0.35) * Math.cos(ny * k * 5.2 + ph2 - t * 0.3);
      const f2 = Math.sin(rad * (14 + u * 16) - t * 0.8 + Math.sin(ang * 5 + ph3) * 1.6);
      const shear = clamp(Math.abs(f1 * 0.65 + f2 * 0.55) * (0.65 + u * 0.8), 0, 1.3);
      const jam = Math.pow(shear * (0.45 + v * 1.1), 3);
      const fJam = jam / (1 + jam);
      const canyon = Math.pow(Math.max(0, 1 - Math.abs(f1 + f2 * 0.45)), 5) * fJam;
      const spec = Math.pow(clamp(fJam * (0.5 + 0.5 * Math.sin(nx * 24 + ny * 18 + f1 * 5)), 0, 1), 4);

      const jamMix = clamp((v - 0.25) / 0.55, 0, 1);
      const rWeb = 0.03 + web * (0.42 + u * 0.42);
      const gWeb = 0.02 + web * 0.78;
      const bWeb = 0.06 + web * 0.96;

      const rJam = 0.04 + fJam * 0.58 + canyon * 0.85 + spec * 0.95;
      const gJam = 0.03 + fJam * 0.34 + canyon * 0.56 + spec * 0.88;
      const bJam = 0.045 + fJam * 0.14 + canyon * 0.22 + spec * 0.82;

      const idx = (py * w + px) * 4;
      buf[idx] = toByte(rWeb * (1 - jamMix) + rJam * jamMix);
      buf[idx + 1] = toByte(gWeb * (1 - jamMix) + gJam * jamMix);
      buf[idx + 2] = toByte(bWeb * (1 - jamMix) + bJam * jamMix);
      buf[idx + 3] = 255;
    }
  }
}

function renderMagnetoAcoustic(buf, w, h, u, v, seed, t) {
  const rng = mulberry32((seed * 83492791) ^ Math.round(u * 977) ^ (Math.round(v * 971) << 11));
  const ph = [rng() * TAU, rng() * TAU, rng() * TAU, rng() * TAU];
  const k1 = 16 + v * 16;
  const k2 = k1 * 1.5;

  for (let py = 0; py < h; py++) {
    const ny = py / h - 0.5;
    for (let px = 0; px < w; px++) {
      const nx = px / w - 0.5;
      // Dual-tone Faraday quasi-crystal standing wave (6-fold + 4-fold)
      let eta = 0;
      for (let m = 0; m < 3; m++) {
        const a = (m * Math.PI) / 3;
        eta += Math.cos((nx * Math.cos(a) + ny * Math.sin(a)) * k1 + ph[m] + t * 0.7);
      }
      eta /= 3;
      const eta2 = 0.5 * (Math.cos(nx * k2 + ph[3] - t * 0.9) + Math.cos(ny * k2 + ph[0] + t * 0.9));
      const wave = (eta + (v > 0.45 ? eta2 * 0.55 : 0)) * clamp(v * 1.25, 0, 1.3);

      // Rosensweig ferrofluid labyrinth domains
      const warpX = nx + 0.06 * Math.sin(ny * 14 + ph[1]) + 0.03 * eta;
      const warpY = ny + 0.06 * Math.cos(nx * 14 + ph[2]) + 0.03 * eta2;
      const lab = Math.sin(Math.hypot(warpX, warpY) * (20 + u * 24) + Math.atan2(warpY, warpX) * 4 + Math.sin(warpX * 19) * 1.7);
      const ferroMask = u > 0.16 ? clamp((lab - (0.35 - u * 0.5)) * 4.5, 0, 1) * clamp(u * 1.35, 0, 1) : 0;

      const caustic = Math.pow(clamp(Math.abs(wave) * 1.25, 0, 1), 2.1);
      const peak = Math.pow(clamp(wave * 1.1, 0, 1), 3.4);
      const rim = Math.exp(-Math.pow(lab - (0.35 - u * 0.5), 2) * 32) * clamp(u * 1.3, 0, 1);

      // Dark obsidian ferrofluid labyrinths interlaced with cyan/gold Faraday caustics
      const rBase = 0.02 + caustic * 0.25 + peak * 0.88 + rim * 0.68;
      const gBase = 0.05 + caustic * 0.68 + peak * 0.78 + rim * 0.55;
      const bBase = 0.11 + caustic * 0.92 + peak * 0.45 + rim * 0.34;
      const dark = 1 - ferroMask * 0.84;

      const idx = (py * w + px) * 4;
      buf[idx] = toByte(rBase * dark + rim * 0.32);
      buf[idx + 1] = toByte(gBase * dark + rim * 0.24);
      buf[idx + 2] = toByte(bBase * dark + rim * 0.14);
      buf[idx + 3] = 255;
    }
  }
}

function renderActiveMarbling(buf, w, h, u, v, seed, t) {
  const rng = mulberry32((seed * 2654435761) ^ Math.round(u * 953) ^ (Math.round(v * 947) << 8));
  const defects = [];
  const nPairs = 2 + Math.round(u * 5);
  for (let i = 0; i < nPairs; i++) {
    defects.push({ x: 0.12 + rng() * 0.76, y: 0.12 + rng() * 0.76, q: 0.5, vx: (rng() - 0.5) * 0.04, vy: (rng() - 0.5) * 0.04 });
    defects.push({ x: 0.12 + rng() * 0.76, y: 0.12 + rng() * 0.76, q: -0.5, vx: (rng() - 0.5) * 0.02, vy: (rng() - 0.5) * 0.02 });
  }
  const ph = rng() * TAU;

  for (let py = 0; py < h; py++) {
    const ny = py / h;
    for (let px = 0; px < w; px++) {
      const nx = px / w;

      // Combed Ebru marbling striations (sharp partitioned bands)
      const combY = ny + 0.09 * Math.sin(nx * 15 + ph + t * 0.25) + 0.045 * Math.cos(ny * 19 - nx * 11);
      const bandPhase = (combY * (7 + v * 6) + 0.45 * Math.sin(nx * 9 + ph)) * TAU;
      const sharp = Math.tanh(Math.sin(bandPhase) * (1.2 + v * 5.2));
      const rMarb = 0.10 + 0.72 * (0.5 + 0.5 * sharp) + 0.14 * Math.cos(bandPhase * 0.5);
      const gMarb = 0.16 + 0.45 * (0.5 - 0.5 * sharp) + 0.28 * Math.max(0, Math.sin(bandPhase * 0.5 + 1.2));
      const bMarb = 0.24 + 0.62 * (0.5 - 0.5 * sharp) + 0.15 * Math.max(0, Math.cos(bandPhase * 0.5 + 2.1));

      // Beris-Edwards Q-tensor crossed-polarizer Schlieren brushes + ±1/2 defect cores
      let theta = 0.3 * Math.sin(nx * 6 + ny * 5 + ph);
      let corePlus = 0;
      let coreMinus = 0;
      for (let i = 0; i < defects.length; i++) {
        const d = defects[i];
        const dx = nx - ((d.x + d.vx * t + 1) % 1);
        const dy = ny - ((d.y + d.vy * t + 1) % 1);
        theta += d.q * Math.atan2(dy, dx);
        const dist2 = dx * dx + dy * dy;
        const glow = Math.exp(-dist2 * 540);
        if (d.q > 0) corePlus += glow;
        else coreMinus += glow;
      }
      const brush = Math.sin(2 * theta - t * 0.25);
      const extinct = brush * brush;
      const retard = 2.6 + (nx * 3.1 + ny * 2.4 + v * 1.8) + 1.15 * Math.cos(2 * theta + ph);
      const rNem = (0.5 + 0.5 * Math.cos(retard)) * extinct * 0.92 + corePlus * 0.95 + coreMinus * 0.22;
      const gNem = (0.5 + 0.5 * Math.cos(retard - 2.094)) * extinct * 0.92 + corePlus * 0.68 + coreMinus * 0.55;
      const bNem = (0.5 + 0.5 * Math.cos(retard - 4.188)) * extinct * 0.92 + corePlus * 0.18 + coreMinus * 0.95;

      const nemMix = clamp((u - 0.18) / 0.38, 0, 1);
      const idx = (py * w + px) * 4;
      buf[idx] = toByte(rMarb * (1 - nemMix) + rNem * nemMix);
      buf[idx + 1] = toByte(gMarb * (1 - nemMix) + gNem * nemMix);
      buf[idx + 2] = toByte(bMarb * (1 - nemMix) + bNem * nemMix);
      buf[idx + 3] = 255;
    }
  }
}

export function renderPhaseField(canvas, sweepId, u, v, seed, time = 0) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  const img = ctx.createImageData(w, h);
  if (sweepId === 'chiral-capillary') renderChiralCapillary(img.data, w, h, u, v, seed, time);
  else if (sweepId === 'jamming-viscoelastic') renderJammingViscoelastic(img.data, w, h, u, v, seed, time);
  else if (sweepId === 'magneto-acoustic') renderMagnetoAcoustic(img.data, w, h, u, v, seed, time);
  else renderActiveMarbling(img.data, w, h, u, v, seed, time);
  ctx.putImageData(img, 0, 0);
}
