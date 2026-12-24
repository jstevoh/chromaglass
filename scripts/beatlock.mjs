#!/usr/bin/env node
/**
 * Does the picture move on the beat, and on the clap? (PLAN 57-4, 59-38)
 *
 *   npm run beatlock                          the measure on films it draws itself, whose answer is known
 *   npm run beatlock -- a.mp4 b.mp4 [--json]  the measure on real films (needs ffmpeg), one row each
 *
 * What was reported (the owner, 2026-12-23, on the rating page of films made to a song): of Galaxy
 * against Stardust Collapse, "To fit the music better there needs to be move movement on the
 * clap"; of Saffron Lace, "A little more movement on the beat". Until now the only number for
 * either was one correlation over a whole song, from a script that was never in the repository
 * (PLAN 57's reel), and it could not tell a kick from a clap.
 *
 * What is measured. The film's own sound goes through the ear the show has (lib/audioFeatures.ts),
 * which says when each beat and each snare or clap was heard. The film's picture, at 160 by 90 and
 * thirty frames a second, is read as how much it changed from the frame before. Each pixel is
 * first divided by the brightness round it, so a lamp that flashes the whole picture, or a patch of
 * liquid that brightens under a palm and stays where it is, is not read as movement: what is left
 * is the picture's pattern going somewhere else. (Dye that lands is also a change of pattern, and
 * is counted. A film's own eyes are still needed.)
 *
 * Then the change in the 0.2 s after a hit is set against the change in the 0.1 s before it:
 *
 *   beat   over the beats that have no clap on them
 *   clap   over the claps, which in most music fall on every other beat
 *   all    over both. Read this one where the ear cannot part them: on a song whose every kick has a
 *          bright click in it, each beat is heard as a clap too, and `beat` is only the few it missed
 *          (2026-12-24, a 125 bpm house track: 64 of 68 "claps" on a kick, 13 to 19 on each beat).
 *
 * 1.00 is a picture that does not know the hit happened. Before against after, and not after
 * against the whole song's median, because a drop moves more than a breakdown whatever it is
 * locked to, and hits are thickest in the drop. A clap on a kick gets the kick's movement too, so
 * `clap over beat` is the number for "movement on the clap": over 1, the clap does something the
 * kick alone does not.
 *
 * The bars are on films drawn here: a square that jumps on the clap alone must read on the clap
 * and not on the beat, one that jumps on the kick the other way round, one that drifts steadily
 * and one that only flashes its lamp on neither; and a marbled plate pressed on the clap must read
 * where its liquid is pushed out and back, and not where the patch under the palm only brightens.
 * No bar is put on a shipped look: what a look should read is the owner's to say, and films are
 * made on a Mac.
 */
import { spawnSync } from 'node:child_process';
import { basename } from 'node:path';
import { analysePcm } from '../src/lib/audioFeatures.ts';
import { arrange, SR } from './arrangement.mjs';

const W = 160, H = 90, FPS = 30, EAR_FPS = 60;
/** The windows round a hit, in seconds; a hit nearer than MIN_GAP to the one before has no quiet before it to be set against. */
const BEFORE = 0.1, AFTER = 0.2, MIN_GAP = 0.2, WITH_CLAP = 0.07;

/** When the show's ear hears each beat and each clap: [seconds]. */
export function hitsOf(pcm, rate) {
  const beats = [], claps = [];
  for (const r of analysePcm(pcm, rate, EAR_FPS)) {
    if ((r.beat ?? r.onsets.kick).hit) beats.push(r.time);
    if (r.onsets.snare.hit) claps.push(r.time);
  }
  return { beats, claps };
}

/**
 * How much the picture's pattern changed into each frame. `frames` is W×H grey values a frame, end
 * to end: sixteen bits, since at eight the rounding of a dimmed picture read as movement (a lamp
 * flash 2.2x).
 *
 * Each pixel is first divided by the mean of the NEAR pixels round it. A palm on the glass thins
 * the liquid under it, so the whole patch under the palm brightens on the hit and dims again as
 * the palm lets up, and nothing in it need have gone anywhere: a blink, which the owner has called
 * distracting where rims did it (PLAN 59-2b). Divided by its surroundings a patch that only
 * brightens is what it was, and a pattern that slides, spreads or folds is not. A lamp over the
 * whole picture is taken out the same way.
 */
const NEAR = 5;
export function movement(frames, local = true) {
  const n = W * H, count = Math.floor(frames.length / n), out = new Float64Array(count);
  let was = new Float64Array(n), now = new Float64Array(n);
  const sums = new Float64Array((W + 1) * (H + 1));
  for (let f = 0; f < count; f++) {
    // The sums of every rectangle from the corner, so the mean round a pixel is four reads.
    let all = 0;
    for (let y = 0; y < H; y++) for (let x = 0, row = 0; x < W; x++) {
      row += frames[f * n + y * W + x];
      sums[(y + 1) * (W + 1) + x + 1] = sums[y * (W + 1) + x + 1] + row;
    }
    all = sums[H * (W + 1) + W] / n;
    // Black stays black: the floor under the divisor is a twentieth of the frame's own mean, so a dark sky's noise is not blown up into movement.
    const floor = 0.05 * all + 1;
    let sum = 0;
    for (let y = 0; y < H; y++) {
      const y0 = Math.max(0, y - NEAR), y1 = Math.min(H, y + NEAR + 1);
      for (let x = 0; x < W; x++) {
        const x0 = Math.max(0, x - NEAR), x1 = Math.min(W, x + NEAR + 1);
        const near = (sums[y1 * (W + 1) + x1] - sums[y0 * (W + 1) + x1] - sums[y1 * (W + 1) + x0] + sums[y0 * (W + 1) + x0]) / ((y1 - y0) * (x1 - x0));
        // `local` false is the control: the whole frame's mean and nothing nearer, as this first read it.
        const i = y * W + x, v = frames[f * n + i] / (local ? near + floor : Math.max(1, all));
        sum += Math.abs(v - was[i]);
        now[i] = v;
      }
    }
    out[f] = f ? sum / n : 0;
    [was, now] = [now, was];
  }
  return out;
}

const mean = (a) => a.reduce((s, x) => s + x, 0) / (a.length || 1);
/** The mean movement between two times, or null where the film has no such frames. */
const between = (m, from, to) => {
  const a = Math.ceil(from * FPS - 1e-6), b = Math.ceil(to * FPS - 1e-6);
  return a < 1 || b > m.length || b <= a ? null : mean(Array.from(m.subarray(a, b)));
};

/** After against before, summed over the hits (a ratio of sums, so one still frame cannot make a hit infinite). */
export function lift(m, hits, all) {
  let before = 0, after = 0, n = 0;
  for (const t of hits) {
    if (all.some((u) => u < t - 1e-6 && u > t - MIN_GAP && t - u > WITH_CLAP)) continue;
    const b = between(m, t - BEFORE, t), a = between(m, t, t + AFTER);
    if (a === null || b === null) continue;
    before += b; after += a; n++;
  }
  return { n, x: before > 0 ? after / before : n ? 1 : NaN, move: n ? after / n : NaN };
}

export function read(frames, pcm, rate, local = true) {
  const { beats, claps } = hitsOf(pcm, rate), m = movement(frames, local);
  const plain = beats.filter((t) => !claps.some((c) => Math.abs(c - t) < WITH_CLAP));
  const all = [...beats, ...claps].sort((a, b) => a - b);
  const beat = lift(m, plain, all), clap = lift(m, claps, all), any = lift(m, all.filter((t, i) => !i || t - all[i - 1] >= WITH_CLAP), all);
  return { beats: beat.n, claps: clap.n, beat: beat.x, clap: clap.x, all: any.x, hits: any.n, clapOverBeat: clap.move / beat.move, moves: mean(Array.from(m)) };
}

const f2 = (x) => (Number.isFinite(x) ? x.toFixed(2) : 'n/a');
const row = (r) => `beat ${f2(r.beat)}x (${r.beats}), clap ${f2(r.clap)}x (${r.claps}), all ${f2(r.all)}x (${r.hits}), clap over beat ${f2(r.clapOverBeat)}, moves ${(100 * r.moves).toFixed(2)}% a frame`;

const args = process.argv.slice(2), films = args.filter((a) => !a.startsWith('--'));
if (films.length) {
  const out = [];
  for (const f of films) {
    const ff = (a) => spawnSync('ffmpeg', ['-nostdin', '-v', 'error', '-i', f, ...a, '-'], { maxBuffer: 2 ** 31 - 1 });
    const pic = ff(['-an', '-vf', `fps=${FPS},scale=${W}:${H}:flags=area`, '-pix_fmt', 'gray16le', '-f', 'rawvideo']);
    const snd = ff(['-vn', '-ac', '1', '-ar', String(SR), '-f', 'f32le']);
    if (pic.status !== 0 || snd.status !== 0 || !snd.stdout.length) { console.log(` FAIL  ${basename(f)}: ${String(pic.stderr) + String(snd.stderr) || 'no sound in it'}`); process.exitCode = 1; continue; }
    const pcm = new Float32Array(snd.stdout.buffer.slice(snd.stdout.byteOffset, snd.stdout.byteOffset + (snd.stdout.length & ~3)));
    const grey = new Uint16Array(pic.stdout.buffer.slice(pic.stdout.byteOffset, pic.stdout.byteOffset + (pic.stdout.length & ~1)));
    const r = { film: basename(f), ...read(grey, pcm, SR) };
    out.push(r);
    if (!args.includes('--json')) console.log(`${r.film.padEnd(38)} ${row(r)}`);
  }
  if (args.includes('--json')) console.log(JSON.stringify(out, null, 1));
} else {
  let failed = 0;
  const check = (name, ok, detail) => { if (!ok) failed++; console.log(`${ok ? ' ok ' : ' FAIL'}  ${name} — ${detail}`); };
  const song = arrange({ bpm: 120, sections: [{ kind: 'verse', bars: 8 }, { kind: 'drop', bars: 8 }], seed: 1 });
  const { beats, claps } = hitsOf(song.pcm, SR), secs = song.pcm.length / SR, count = Math.floor(secs * FPS);
  check('the ear hears the song it is judged with', beats.length > 40 && claps.length > 20, `${beats.length} beats and ${claps.length} claps in ${secs.toFixed(0)} s`);

  /** A lit square on a dim ground, `x(t)` pixels along, under a lamp of `lamp(t)`. */
  const draw = (x, lamp = () => 1) => {
    const buf = new Uint16Array(count * W * H);
    for (let f = 0; f < count; f++) {
      const t = f / FPS, l = lamp(t), at = x(t);
      for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
        // The square's edges carry their fraction of a pixel, so a slow drift is a slow change and not a jump now and then.
        const u = ((i - at) % W + W) % W, cover = Math.max(0, Math.min(1, u + 1)) - Math.max(0, Math.min(1, u - 40 + 1)) + (u > W - 1 ? u - W + 1 : 0);
        buf[f * W * H + j * W + i] = Math.round(256 * l * (30 + (j > 25 && j < 65 ? 100 * Math.min(1, cover) : 0)));
      }
    }
    return buf;
  };
  // Eased out over a tenth of a second from the hit, as a press or a paddle moves the liquid, over a slow drift that is always there.
  const pushes = (hits, px) => (t) => 6 * t + hits.reduce((s, h) => s + (t > h ? px * Math.min(1, (t - h) / 0.1) : 0), 0);
  const plain = beats.filter((t) => !claps.some((c) => Math.abs(c - t) < WITH_CLAP));
  const flash = (t) => 1 + 0.6 * claps.reduce((s, h) => s + (t >= h ? Math.exp(-(t - h) / 0.08) : 0), 0);
  const on = (name, buf) => { const r = read(buf, song.pcm, SR); return { name, r }; };
  const clap = on('clap', draw(pushes(claps, 3))).r, beat = on('beat', draw(pushes(plain, 3))).r;
  const drift = on('drift', draw((t) => 6 * t)).r, lamp = on('lamp', draw((t) => 6 * t, flash)).r;
  check('a square pushed on the claps alone reads on the clap and not on the beat', clap.clap > 2 && clap.beat < 1.2 && clap.beat > 0.8 && clap.clapOverBeat > 2, row(clap));
  check('one pushed on the beats without a clap reads on the beat and not on the clap', beat.beat > 2 && beat.clap < 1.2 && beat.clap > 0.8 && beat.clapOverBeat < 0.5, row(beat));
  check('one that only drifts reads on neither', Math.abs(drift.beat - 1) < 0.1 && Math.abs(drift.clap - 1) < 0.1, row(drift));
  check('and a lamp flashed on the claps is not movement', Math.abs(lamp.clap - 1) < 0.2, row(lamp));

  /*
    A marbled plate under a palm, as a press on the glass is: the liquid within the palm's reach
    pushed out from its middle by `push` of the way and let back (`strain`), and the patch under
    the palm brighter by `glow` while it is down (`blink`). The marbling is a few bent sines, fine
    enough that a pixel's neighbours hold several veins of it.
  */
  const marble = (x, y) => 0.5 + 0.25 * Math.sin(x / 1.1 + 2 * Math.sin(y / 5.1)) + 0.25 * Math.cos(y / 0.9 + 1.5 * Math.sin(x / 4.3));
  const palm = (t) => claps.reduce((s, h) => s + (t > h ? Math.min(1, (t - h) / 0.04) * Math.exp(-Math.max(0, t - h - 0.04) / 0.12) : 0), 0);
  const plate = (push, glow) => {
    const buf = new Uint16Array(count * W * H), cx = W / 2, cy = H / 2, R = 38;
    for (let f = 0; f < count; f++) {
      const t = f / FPS, p = palm(t);
      for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
        const dx = i - cx, dy = j - cy, r2 = (dx * dx + dy * dy) / (R * R), bowl = r2 < 1 ? (1 - r2) * (1 - r2) : 0;
        // Pushed out by the palm: what is seen here came from nearer the middle. The slow drift is there whatever the palm does.
        const k = 1 - push * p * bowl;
        buf[f * W * H + j * W + i] = Math.round(256 * 120 * marble(cx + dx * k + 2 * t, cy + dy * k) * (1 + glow * p * bowl));
      }
    }
    return buf;
  };
  const blinks = plate(0, 0.5);
  const strain = on('strain', plate(0.08, 0)).r, blink = on('blink', blinks).r, whole = read(blinks, song.pcm, SR, false);
  check('a marbled plate pushed out a twelfth of the way and let back under a palm on the clap reads on the clap', strain.clap > 1.25 && strain.clapOverBeat > 1.25 && Math.abs(strain.beat - 1) < 0.1, row(strain));
  check('and the same plate only brightening under the palm, nothing moved, does not (and would, were each pixel not weighed against those round it)', Math.abs(blink.clap - 1) < 0.1 && Math.abs(blink.clapOverBeat - 1) < 0.1 && whole.clap > 1.25,
    `${row(blink)}; divided by the whole frame's mean alone it read clap ${f2(whole.clap)}x`);
  console.log(failed ? `beatlock: ${failed} failed` : 'beatlock: all ok');
  process.exit(failed ? 1 : 0);
}
