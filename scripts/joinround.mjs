// Two pairs of touching drops: waist and shape over time under named settings.
import { openLab } from './lab.mjs';
const N = Number(process.env.N) || 256, arms = JSON.parse(process.argv[2]), SECS = +(process.argv[3] ?? 2), EVERY = +(process.argv[4] ?? 6);
const { page, close } = await openLab();
page.on('console', (m) => { if (/gpu error|device lost/i.test(m.text())) console.log(m.text().slice(0, 200)); });
for (const [name, set] of Object.entries(arms)) {
  const t0 = Date.now();
  const r = await page.evaluate(async ({ N, set, SECS, EVERY }) => {
    const over = { ...lab.look('classic').settings, thinGap: 1, turbScale: 0, filmHold: 0, oilTension: 0.9, ...set, dt: 0.004, magnetSeconds: 1 / 60 };
    await lab.create(N, N); const s = lab.solver(); await lab.step(1, over);
    const P = [{ R: N / 16, y: 0.3 }, { R: N / 32, y: 0.72 }], O = 1;
    s.layOil(() => 0);
    s.layOil((x, y) => { let c = 0; for (const p of P) for (const g of [-1, 1]) c = Math.max(c, Math.min(1, Math.max(0, 0.5 + p.R - Math.hypot((x - 0.5) * N - g * (p.R - O), (y - p.y) * N)))); return c; });
    const out = [];
    for (let k = 0; k <= SECS * 60; k += EVERY) {
      if (k) await lab.step(EVERY, over);
      const f = await s.readField('mix');
      out.push([k / 60, ...P.map((p) => {
        const yc = Math.round(p.y * N), h = Math.round(2.6 * p.R), xc = N / 2; let w = 0, cx = 0, cy = 0, xx = 0, yy = 0, xy = 0; const col = [];
        for (let i = xc - h; i < xc + h; i++) { let t = 0; for (let j = yc - h; j < yc + h; j++) { const v = f[(i + j * N) * 4]; t += v; const c = v > 0.5 ? 1 : 0; w += c; cx += c * i; cy += c * j; xx += c * i * i; yy += c * j * j; xy += c * i * j; } col.push(t); }
        cx /= w; cy /= w; xx = xx / w - cx * cx; yy = yy / w - cy * cy; xy = xy / w - cx * cy;
        const q = Math.sqrt((xx - yy) ** 2 / 4 + xy * xy), a = Math.sqrt(((xx + yy) / 2 + q) / ((xx + yy) / 2 - q));
        const m = Math.min(...col.slice(h - 2, h + 2)) / Math.min(Math.max(...col.slice(0, h)), Math.max(...col.slice(h)));
        return [+(a.toFixed(3)), +m.toFixed(2), Math.round(w)];
      })]);
    }
    return out;
  }, { N, set, SECS, EVERY });
  console.log(`== ${name} ${JSON.stringify(set)} (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
  console.log(r.map(([t, a, b]) => `${t.toFixed(2)}  R16 asp ${a[0]} waist ${a[1]} n ${a[2]} | R8 asp ${b[0]} waist ${b[1]} n ${b[2]}`).join('\n'));
}
await close();
