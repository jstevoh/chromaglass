/**
 * What the ray tracer hands its denoiser, read off the shipped kernel (PLAN 52-13i, 52-13h).
 *
 * `npm run raytrace` used to say one thing about the denoiser: how far its picture is from the
 * reference, on a Mac. That says it is soft and not why. The why is in the planes MetalFX is
 * given beside the picture, a depth, a normal, what each face does to the light, and those are
 * the tracer's own work: they have right answers a page of algebra gives, and no Mac is needed
 * to ask for them. So scripts/raycpu/ compiles the kernel's own text (trace.msl after
 * optics.msl, as they ship) for this machine's processor and runs it, and each line below holds
 * one plane to the geometry. What MetalFX then makes of them is lines 6 and 13 on a Mac.
 *
 * The scene comes in as RayRenderer.load packs it: `packed` restates that packing (the camera's
 * three vectors, the projection, which number sits where), so a change there is a change here.
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';

const MSL = 'mac/Sources/ChromaGlassRay/Resources';
const TMP = 'node_modules/.cache/raycpu';
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const sub = (a, b) => a.map((v, i) => v - b[i]);
const unit = (a) => { const l = Math.hypot(...a); return a.map((v) => v / l); };
const p3 = (v) => (Number.isFinite(v) ? v.toPrecision(3) : String(v));

/** Compile the kernel's text for this machine. `defs` are the kernel's own switches; `text` puts another trace.msl in its place (a control). */
export function compileRayCpu(name, defs = [], text = null) {
  mkdirSync(`${TMP}/${name}`, { recursive: true });
  if (text !== null) writeFileSync(`${TMP}/${name}/trace.msl`, text);
  const exe = `${TMP}/${name}/raycpu`;
  const r = spawnSync('g++', ['-std=c++20', '-O2', '-fsingle-precision-constant', '-Wno-attributes', '-pthread', ...defs.map((d) => `-D${d}`),
    ...(text !== null ? [`-I${TMP}/${name}`] : []), `-I${MSL}`, '-Iscripts/raycpu', 'scripts/raycpu/main.cpp', '-o', exe], { encoding: 'utf8' });
  const said = r.error ? String(r.error.message) : (r.stderr || '').split('\n').filter((l) => /error/.test(l)).slice(0, 3).join(' | ');
  return { exe, ok: r.status === 0, said };
}

/** The camera and the scene's numbers, as RayRenderer.load works them out. */
export function packed(s, { size, grid, samples = 1, strata = 4, bounces = 8, frame = 0, jitter = [0, 0], guides = true }) {
  const [w, h] = size, f = unit(sub(s.target, s.eye)), r = unit(cross(f, s.up)), u = cross(r, f), th = Math.tan(s.fovY / 2), aspect = w / h;
  const near = 0.001, far = 10, view = [[...r, -dot(r, s.eye)], [...u, -dot(u, s.eye)], [...f.map((v) => -v), dot(f, s.eye)], [0, 0, 0, 1]];
  const proj = [[1 / (th * aspect), 0, 0, 0], [0, 1 / th, 0, 0], [0, 0, far / (near - far), (far * near) / (near - far)], [0, 0, -1, 0]];
  const vp = proj.map((row) => [0, 1, 2, 3].map((c) => row.reduce((a, v, k) => a + v * view[k][c], 0)));
  const media = [0, 1, 2, 3].map((i) => (s.media[i] ? [...s.media[i], 0] : [1, 0, 0, 0]));
  const lm = (l) => (s.layers[l] ? s.layers[l].above | (s.layers[l].below << 8) : 0), spheres = s.spheres || [];
  const lights = [0, 1, 2, 3].map((i) => s.lights[i] || new Array(12).fill(0));
  const nums = [...s.eye, s.aperture, ...r.map((v) => v * th * aspect), s.focus ?? 1, ...u.map((v) => v * th), s.plate[0], ...f, s.plate[1], ...media.flat(),
    w, h, frame, samples, bounces, s.layers.length, grid, Math.min(s.lights.length, 4), lm(0), lm(1), strata, spheres.length, ...jitter, s.lightBlur, guides ? 1 : 0,
    ...[0, 1, 2, 3].flatMap((c) => vp.map((row) => row[c])), ...lights.flat()];
  const heights = [0, 1].flatMap((l) => { const L = s.layers[l]; if (!L) return [1, -1]; return L.heights ? [L.side, ...L.heights] : [1, L.flat]; });
  return { text: [...nums, ...heights, ...(s.dye || [1, 1, 1]), ...spheres.flat()].join(' '), camera: { f, r, u, th, aspect } };
}

/** Run the kernel over every pixel of a scene: the four-float planes it writes, and how often it asked the accelerator. */
export function traceCpu(exe, name, s, how) {
  const opts = { size: [160, 100], grid: 64, ...how }, at = `${TMP}/${name}`, { text, camera } = packed(s, opts);
  writeFileSync(`${at}.txt`, text);
  const r = spawnSync(exe, [`${at}.txt`, `${at}.f32`], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`raycpu ${name}: ${(r.stderr || '').slice(0, 300)}`);
  const b = readFileSync(`${at}.f32`), all = new Float32Array(b.buffer, b.byteOffset, b.length / 4), n = opts.size[0] * opts.size[1] * 4;
  const [color, depth, normal, albedo, spec] = [0, 1, 2, 3, 4].map((i) => all.subarray(i * n, (i + 1) * n));
  return { ...JSON.parse(r.stdout), color, depth, normal, albedo, spec, camera, eye: s.eye };
}
