#!/usr/bin/env node
/**
 * A frame-stepped film from the native Mac app (PLAN 13-native-film-1).
 *
 *   npm run nativefilm -- [--look classic] [--seed 5] [--seconds 20] [--fps 60] [--warm 2]
 *                         [--out <dir>] [--sdr] [--no-build] [--watch] [--film <movie>]
 *
 * docs/filming.md sends colour, light, HDR and smoothness films to the native app on the
 * MacBook Pro, and until this there was no way to make one there but by hand: Record in the
 * app, at the screen's pace, where a frame the encoder was late for is a frame the take
 * dropped. This drives the debug app the way a measuring run does (`--dawn-plate`), with the
 * show's own page playing its plate on the Dawn helper (`--from-page`), and records the
 * helper's own surfaces (`SurfaceRecorder.swift`: HEVC Main10 HLG from the half-float wall,
 * tagged P3 on a screen that shows it; `--sdr` for 8-bit H.264) with `--film-step <fps>`:
 *
 *   - the app tells the helper to run its engine on the fixed show clock (`{"stepped": fps}`,
 *     scripts/dawnplate-host.mjs), so each drawn frame is exactly 1/fps of show time and the
 *     solver takes exactly the steps that time owes, however long the frame took to make;
 *   - the app tells the page the same (`stepped`) and steps the page's own show clock to each
 *     frame before the helper draws it (`showStep`, src/components/plateMacStep.ts), so what
 *     the page times (Evolve's drift, the look fades, the sequencer, the glides) moves on the
 *     film's clock too (13-native-film-1c);
 *   - the app asks for one frame at a time and waits for the encoder to take each one before
 *     asking for the next, so no frame is dropped and the take's times are frame n / fps; and
 *     it asks the next the moment the last is handed over, not on the wall's next refresh, so
 *     a film is made as fast as the helper draws and the encoder takes (13-native-film-1f);
 *   - with `--film <movie>`, the plate's film picture under the liquid is read frame by frame
 *     and named by the show time of the frame it goes under (FilmStep.swift, 1e);
 *   - the first `--warm` seconds of show time are drawn and not kept (the page laying its
 *     look), then `--seconds` of it are, and the app quits when the take is whole.
 *
 * The bars, from the app's own report (`steppedFilm` and the take's entry under `takes`):
 * the take whole, exactly fps × seconds frames kept and appended, none dropped by either the
 * copy or the encoder, none held; then ffprobe on the file: that frame count, that rate, and
 * HEVC with HLG and BT.2020 tags (H.264 BT.709 with `--sdr`). `--watch` runs `npm run watch`
 * on the take afterwards for the look itself.
 *
 * Then the page's half: it fixed its clock at the film's rate and was stepped (the frames
 * drawn before it answered, which only the warm-up may hold, are `behind`), none refused;
 * and how fast the film was made, frames a wall second against the wall's own refresh. With
 * `--film`, the film's source must be the stepped reader and have named frames.
 *
 * What a stepped film does not carry: the system's sound (a take made slower than real time
 * has no sound to keep in step with), and what the page still reads off the wall (the
 * desk's own film beside the plate, the music's song position; docs/filming.md). Its cloud
 * checks are `npm run helperstep`, the helper's clock and step count on software WebGPU, and
 * `npm run macstep`, the page's half; this is the Mac's, run under maclock on the MacBook Pro
 * (docs/plan/needs/13-native-film-1-mbp.md).
 */
import { build } from 'esbuild';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildPlateBundle } from './dawnplate-pack.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const flag = (f) => args.includes(`--${f}`);
const opt = (name, d) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : d; };

if (process.platform !== 'darwin') {
  console.log('nativefilm: the native app is a Mac app; run this on the MacBook Pro (the cloud check is `npm run helperstep`)');
  process.exit(1);
}

const look = opt('look', 'classic'), seed = opt('seed', '5');
const seconds = Number(opt('seconds', 20)), fps = Number(opt('fps', 60)), warm = Number(opt('warm', 2));
const sdr = flag('sdr');
const film = opt('film', '') ? resolve(opt('film', '')) : '';
if (film && !existsSync(film)) throw new Error(`nativefilm: no film at ${film}`);
if (!(seconds > 0) || !(fps > 0 && fps <= 240) || !(warm >= 0)) throw new Error('nativefilm: --seconds over 0, --fps from 1 to 240, --warm 0 or more');
const out = resolve(opt('out', join(root, 'scratch', 'nativefilm')));
mkdirSync(out, { recursive: true });
const stem = `${look}-seed${seed}-${fps}fps-${seconds}s${film ? '-film' : ''}${sdr ? '-sdr' : ''}`;
const take = join(out, `${stem}.mp4`), results = join(out, `${stem}.json`);

let failed = 0;
const line = (ok, text) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${text}`); if (!ok) failed++; };
const run = (cmd, a, o = {}) => { const r = spawnSync(cmd, a, { stdio: 'inherit', cwd: root, ...o }); if (r.status !== 0) throw new Error(`${cmd} ${a.join(' ')} failed (${r.status})`); return r; };

// The show the app serves is dist/ (the debug app's server runs the repository's), so it is
// built first; `--no-build` keeps a dist/ already built at this commit.
if (!flag('no-build')) run('npm', ['run', 'build']);
const cache = join(root, 'node_modules', '.cache', 'dawnplate');
mkdirSync(cache, { recursive: true });
await buildPlateBundle(join(cache, 'plate.mjs'));
await build({ entryPoints: [join(root, 'scripts/dawnplate-entry.ts')], bundle: true, format: 'iife', platform: 'browser', outfile: join(cache, 'plate-page.js'), logLevel: 'warning', absWorkingDir: root, logOverride: { 'empty-import-meta': 'silent' } });

// The dawn.node with the IOSurface import (mac/dawn/build.sh, twenty minutes the first time,
// then cached), as `npm run dawnplate -- --app` finds it.
let dawnNode = process.env.CG_DAWN_NODE;
if (!dawnNode) {
  const r = spawnSync('bash', [join(root, 'mac/dawn/build.sh')], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] });
  if (r.status !== 0) throw new Error('mac/dawn/build.sh failed');
  dawnNode = r.stdout.trim().split('\n').pop();
}
const pkg = join(root, 'mac');
run('swift', ['build', '--package-path', pkg, '--product', 'ChromaGlassNative']);
const binDir = spawnSync('swift', ['build', '--package-path', pkg, '--show-bin-path'], { encoding: 'utf8' }).stdout.trim();

/*
  A user data folder of its own, so the film opens on the look asked and not on the last show
  this Mac played, and the query fixes the look and the seed: the same film from the same
  commit. No `lockstep`: that steps once a frame whatever the clock says, which a 30 fps film
  would play at double speed. `--seconds` is the report's interval; a stepped film writes its
  report when the take is whole and quits.
*/
const env = {
  ...process.env, CHROMAGLASS_REPO: root, CG_DAWN_NODE: dawnNode, CG_DAWNPLATE_BUNDLE: join(cache, 'plate.mjs'),
  CHROMAGLASS_USER_DATA: mkdtempSync(join(tmpdir(), 'cg-nativefilm-')),
  CHROMAGLASS_QUERY: `?look=${encodeURIComponent(look)}&seed=${encodeURIComponent(seed)}`,
  CHROMAGLASS_BONJOUR: '0', CHROMAGLASS_CHECK_ON_TOP: '1',
};
delete env.SHOW_KEY; delete env.PORT; delete env.CHROMAGLASS_OFFLINE;
const appArgs = ['--dawn-plate', results, '--from-page', '--seconds', '10',
  '--record', take, '--record-seconds', String(seconds), '--film-step', String(fps), '--film-warm', String(warm), ...(sdr ? ['--sdr'] : []), ...(film ? ['--film', film] : [])];
// The app's own stall watch ends a film that stops moving (DawnPlate filmWatch: no frame for 15 s);
// this is the backstop for an app that hangs outright. It allows a whole film at one frame a second,
// well under the slowest film measured before 1f (asked on the page-mode wall's refresh on the
// MacBook Pro, 8.4 Hz, 3.7 frames a second, 12-23), plus the build of the plate and the take's close.
const capS = Math.ceil((warm + seconds) * fps) + 300;
const t0 = Date.now();
const r = spawnSync(join(binDir, 'ChromaGlassNative'), appArgs, { env, stdio: 'inherit', timeout: capS * 1000 });
const tookS = (Date.now() - t0) / 1000;
line(r.status === 0, `the app ran the film and quit: exit ${r.status ?? r.signal} after ${tookS.toFixed(0)} s (bar 0, within ${capS} s)`);
if (!existsSync(results)) { line(false, `no report at ${results}`); process.exit(1); }
const rep = JSON.parse(readFileSync(results, 'utf8'));
const want = Math.round(fps * seconds);
const sf = rep.steppedFilm ?? {};
line(sf.whole === true && sf.kept === want && sf.held === 0,
  `the stepped film: whole ${sf.whole}, ${sf.kept} of ${want} frames kept after ${sf.warm} warm, ${sf.held} held (bar whole, exactly ${want}, 0), ${sf.seen} seen`);
const t = (rep.takes ?? []).at(-1) ?? {};
const drops = t.dropped ?? {};
const dropped = (drops.copiesBehind ?? 0) + (drops.encoderBehind ?? 0) + (drops.failed ?? 0);
// The recorder writes `stepped` as a flag (SurfaceRecorder.swift `stepped: Bool`); the rate the take
// was stepped at is the film's own `steppedFilm.fps`, so the line asks for both: a take that ran on
// the wall clock, or a film stepped at a rate other than the one asked, fails here rather than in
// the ffprobe line further down where the cause would be harder to read.
line(t.appended === want && dropped === 0 && t.stepped === true && sf.fps === fps,
  `the take: ${t.appended} of ${want} frames appended, ${dropped} dropped (${JSON.stringify(drops)}; bar 0), stepped ${t.stepped} at ${sf.fps} fps (bar true at ${fps}), ${t.codec}`);
// The page's half (1c). The page answers `stepped` once its plate opened, so the frames drawn
// before (`behind`) are the first few of the warm-up; one past it is a kept frame whose look
// lagged its liquid. `told` counts the steps asked of the page: none means the page never
// fixed its clock and the film's look ran on the wall's.
const pg = sf.page ?? {};
const warmFrames = Math.round(warm * fps);
line(pg.steps === true && pg.told > 0 && pg.answered >= pg.told - 1 && pg.refused === 0 && pg.behind <= warmFrames,
  `the page's clock: stepped ${pg.steps}, ${pg.told} steps told, ${pg.answered} answered, ${pg.refused} refused, ${pg.behind} frames drawn ahead of it (bar stepped, told over 0, refused 0, behind at most the ${warmFrames} warm frames)`);
// How fast it was made (1f): before it, one frame was asked a refresh of the page-mode wall. No bar
// on the number, which is the Mac's load as much as the app's; it is the reading the plan asks for.
const frameRate = (sf.seen ?? 0) / Math.max(1, rep.seconds ?? tookS);
console.log(`     made at ${frameRate.toFixed(1)} frames a wall second (the wall refreshed at ${(rep.refreshHz ?? 0).toFixed(1)} Hz; ${(rep.busyWaits ?? 0)} waits for a free surface), ${((sf.seen ?? 0) / fps).toFixed(1)} s of show in ${tookS.toFixed(0)} s`);
if (film) {
  const src = rep.film?.source ?? {};
  line(src.stepped === true && src.named > 0 && !src.failed,
    `--film: the stepped reader named ${src.named} frames (${src.idle} repeats, ${src.loops} loops, ${src.width}x${src.height}; bar stepped, over 0, no failure: ${JSON.stringify(src.failed ?? null)})`);
}
if ((rep.errors ?? []).length) line(false, `the helper's errors: ${JSON.stringify(rep.errors).slice(0, 400)}`);

const probe = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-count_frames', '-show_entries',
  'stream=codec_name,nb_read_frames,r_frame_rate,color_transfer,color_primaries,width,height', '-of', 'json', take], { encoding: 'utf8' });
const s = probe.status === 0 ? JSON.parse(probe.stdout).streams?.[0] ?? {} : {};
const [num, den] = String(s.r_frame_rate ?? '0/1').split('/').map(Number);
const rate = den ? num / den : 0;
const tagsOk = sdr ? s.codec_name === 'h264' && s.color_transfer === 'bt709'
  : s.codec_name === 'hevc' && s.color_transfer === 'arib-std-b67' && s.color_primaries === 'bt2020';
line(Number(s.nb_read_frames) === want && Math.abs(rate - fps) < 0.01 && tagsOk,
  `ffprobe: ${s.nb_read_frames} frames at ${rate.toFixed(3)} fps (bar ${want} at ${fps}), ${s.codec_name} ${s.color_transfer}/${s.color_primaries} (bar ${sdr ? 'h264 bt709' : 'hevc arib-std-b67/bt2020'}), ${s.width}x${s.height}`);
console.log(`take ${take}\nreport ${results}`);

if (flag('watch') && failed === 0) run('npm', ['run', 'watch', '--', take]);
console.log(failed ? `nativefilm: ${failed} failed` : 'nativefilm: all ok');
process.exit(failed ? 1 : 0);
