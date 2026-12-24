#!/usr/bin/env node
/**
 * Does the picture move on the beat, and on the clap? (PLAN 57-4, 59-38)
 *
 *   npm run beatlock                          the measure on films it draws itself, whose answer is known
 *   npm run beatlock -- a.mp4 b.mp4           the measure on real films (needs ffmpeg), one row each
 *                      [--json] [--track]     the rows as JSON; the mean movement frame by frame round a clap and round a beat
 *
 * What was reported (the owner, 2026-12-23, on the rating page of films made to a song): of Galaxy
 * against Stardust Collapse, "To fit the music better there needs to be move movement on the
 * clap"; of Saffron Lace, "A little more movement on the beat". Until now the only number for
 * either was one correlation over a whole song, from a script that was never in the repository
 * (PLAN 57's reel), and it could not tell a kick from a clap.
 *
 * What is measured: how far the picture's detail is carried from one frame to the next, in
 * pixels of a picture 160 wide, thirty times a second. Each 17-pixel window of the last frame is
 * asked how far it must slide to become this frame's, once its brightness is let go: lighter or
 * darker, more or less contrast, tilted or bowed across the window (`carried`, below). The slide
 * is the movement; the brightness is thrown away. The film's own sound goes through the ear the
 * show has (lib/audioFeatures.ts), which says when each beat and each snare or clap was heard,
 * and the movement in the 0.2 s after a hit is set against the movement in the 0.1 s before it:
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
 * `clap over beat`, the clap's number over the beat's, is the one for "movement on the clap":
 * over 1, the clap does something the kick alone does not. Beside each number is how many hits
 * it is over and, where the hits change the picture's detail at all, how much of that change is
 * a slide (below). The last numbers are how far the picture is carried over the whole film, as
 * a share of its width a second; how much of it there was anything in to follow, where that is
 * under nine tenths; and how much of it slid further on a hit than this can follow.
 *
 * Why the slide and not the change. This first read how much each pixel changed, divided by the
 * brightness round it, and a review of it (2026-12-24) drew plates on which nothing moved and
 * read movement: a palm on the glass thins the liquid under it, so the patch under it brightens
 * on the hit and dims as the palm lets up, and where the pattern is broader than the few pixels
 * the brightness was taken over, or the dye absorbs light instead of only passing less of it, the
 * division does not take that out (a blink on veins six times broader read 1.70x; a real push of
 * the liquid on fine veins, 1.35x). A blink is what the owner called distracting where bubble rims
 * did it (PLAN 59-2b), so a measure that rewards one would be steering the looks toward it. One
 * pattern relit is not a slide to this: thinned dye changes a patch's light by a gain on its
 * logarithm and a lamp by an offset, which is why the fit is on the logarithm and lets both go,
 * and the tilt and bow let a palm's edge cross the window. On the first real films the two
 * measures agreed (the clap's palm on Galaxy: 1.42x to 1.88x by the change, 1.40x to 1.80x by
 * the slide), and a block match of the same frames, which shares nothing with this fit, reads
 * the clap within a tenth of it (1.10 pixels against 1.04 on Galaxy, 0.63 against 0.66 on
 * Stardust Collapse; the second review, the same day). So the palm does carry the picture; the
 * slide's own picture of it is the liquid going outward from the palm's middle.
 *
 * What it cannot see, and says so:
 *
 *   - Two patterns in one window, one of them blinking: bubble rims that darken over veins that
 *     do not, one of two dyes brightening, veins lit until their crests clip to white. The fit
 *     has one gain a window, the rest of the change falls a little on the slopes, and it reads
 *     as a small slide (1.2x to 1.4x on the clap over a slow drift, and many times on a plate
 *     otherwise dead still). What tells it from a push is how much of the change the slide
 *     explains: three quarters or more for a push, a twentieth to a tenth for these, and for a
 *     real look that answers a hit with new dye landing, a third (Saffron Lace's kicks, 24% to
 *     29%). So every number carries that share, and one under a third is change, not movement:
 *     look at the film.
 *   - Shapes broader than its window with no finer detail in them. Such a shape swelling and
 *     the same shape brightening are one thing to this and to an eye; it reads neither, and the
 *     row says how much of the picture was followed. A film with under a fifth of it to follow,
 *     or fewer than eight hits heard, is not read at all (a black film read 1.00x on every
 *     number, like a picture that ignores its music).
 *   - A slide of more than two pixels a frame (a third of the width a second). It is true to a
 *     tenth up to one pixel, reads a fifth long at one and a half on the finest veins, and stops
 *     at two; the row says how much of the picture was past that on a hit.
 *   - A flash, a colour change or new dye landing where nothing was are not slides: a look that
 *     answers the clap that way reads near 1.00 here, and is for the eye.
 *
 * The bars are on films drawn here from the song's true times (scripts/arrangement.mjs keeps
 * them), a frame behind the sound as a show is, and read with the ear's: a square that jumps on
 * the clap alone must read on the clap and not on the beat, one that jumps on the kick the other
 * way round, one that drifts steadily and one that only flashes its lamp on neither; a marbled
 * plate pushed outward under a palm on the clap must read, and the same plate only brightening
 * must not, in gain or in absorbing dye, on fine veins and on broad ones, where a plain frame
 * difference reads every one of them as movement; the second patterns above must show their
 * small share; a drift that is faster where the claps are must read on neither; a film with
 * nothing to read must say so; and a drift must read its own distance, faint or strong. No bar
 * is put on a shipped look: what a look should read is the owner's to say, and films are made
 * on a Mac.
 */
import { spawnSync } from 'node:child_process';
import { basename } from 'node:path';
import { pathToFileURL } from 'node:url';
import { analysePcm } from '../src/lib/audioFeatures.ts';
import { arrange, SR } from './arrangement.mjs';

const W = 160, H = 90, FPS = 30, EAR_FPS = 60;
/** The windows round a hit, in seconds; a hit nearer than MIN_GAP to the one before has no quiet before it to be set against. */
const BEFORE = 0.1, AFTER = 0.2, MIN_GAP = 0.2, WITH_CLAP = 0.07;
/*
  A window is 2·HALF+1 pixels a side, a ninth of the picture's width, and there is one every STEP.
  DETAIL is the least a window must hold to be followed: the energy of its slopes once level, tilt
  and bow are out of them, a pixel. Under it there is nothing in the window finer than the window
  (black sky, a flat wash, one broad slope), any slide would fit, and it is read as none. On the
  films this was made on, 5% of Galaxy's windows and 10% of Saffron Lace's fall under it; of a
  plate with nothing finer than two windows across, all of them. SLIP is the weight against
  sliding in the fit itself, as a share of the window's own slope energy: straight veins say
  nothing of a slide along themselves, and with no weight the film's grain alone slides them. As
  a share and not a fixed amount, because a fixed one (0.05, which this first had) read a faint
  plate short: veins a tenth as strong 5.4 pixels a second for 7.5, broad ones a third as strong
  3.3; and still stripes with grain 0.23 where this reads 0.06. FAR is the furthest one frame's
  slide is believed, pixels: past the width of the detail the fit is no longer true, and a film
  that moves further reads short, which its row says (`past`). STILL is the movement that counts
  as none, pixels a frame (a thousandth of the width a second): added to both sides of every
  ratio, so a picture that holds still until the hit reads many times and not "n/a", and one that
  never moves reads 1.00. SETTLE is how long into a film the hits begin to count, seconds: the ear
  takes its first bars to find the beat (in the song drawn below it calls four beats that are not
  there before 3.5 s and none after), and a look is still pouring its opening. HITS_LEAST and
  SEEN_LEAST are the least a film must have to be read at all: hits that count, and the share of
  its windows with anything in them to follow.
*/
const HALF = 8, STEP = 8, DETAIL = 3e-4, SLIP = 0.01, FAR = 2, STILL = 0.005, SETTLE = 4, HITS_LEAST = 8, SEEN_LEAST = 0.2;
/*
  The smoothing and the slope, five taps each, made as a pair (Farid and Simoncelli, 2004): the
  slope along one way is taken with the smoothing across the other, and the change between frames
  with the smoothing both ways, so all three have lost the same share of the fine detail and their
  ratio, the slide, is true. With a plain difference for the slope a drifting plate read 1.3 times
  its speed: the slope of veins seven pixels across came out short and the change did not.
*/
const SMOOTH = [0.037659, 0.249153, 0.426375, 0.249153, 0.037659], SLOPE = [-0.109604, -0.276691, 0, 0.276691, 0.109604];

/** When the show's ear hears each beat and each clap: [seconds]. */
export function hitsOf(pcm, rate) {
  const beats = [], claps = [];
  for (const r of analysePcm(pcm, rate, EAR_FPS)) {
    if ((r.beat ?? r.onsets.kick).hit) beats.push(r.time);
    if (r.onsets.snare.hit) claps.push(r.time);
  }
  return { beats, claps };
}

/*
  The window's own smooth shapes: level, two tilts and three bows, each at right angles to the
  rest over the window (a square grid about its middle), so taking them out of a signal is six sums.
*/
const SIDE = 2 * HALF + 1, CELLS = SIDE * SIDE, BOWS = 6;
const SHAPES = new Float64Array(BOWS * CELLS), SHAPE_SQ = new Float64Array(BOWS);
for (let j = 0, c = 0; j < SIDE; j++) for (let i = 0; i < SIDE; i++, c++) {
  const x = i - HALF, y = j - HALF, mid = HALF * (HALF + 1) / 3;
  const p = [1, x, y, x * x - mid, x * y, y * y - mid];
  for (let k = 0; k < BOWS; k++) { SHAPES[k * CELLS + c] = p[k]; SHAPE_SQ[k] += p[k] * p[k]; }
}

/** Five taps along x (`step` 1) or y (`step` W), wherever all five are on the picture. */
function taps(src, dst, k, step) {
  const mx = step === 1 ? 2 : 0, my = step === 1 ? 0 : 2;
  for (let y = my; y < H - my; y++) for (let x = mx, i = y * W + mx; x < W - mx; x++, i++) {
    dst[i] = k[0] * src[i - 2 * step] + k[1] * src[i - step] + k[2] * src[i] + k[3] * src[i + step] + k[4] * src[i + 2 * step];
  }
}

/**
 * How far the picture's detail is carried into each frame, pixels at W wide. `frames` is W×H grey
 * values a frame, end to end, sixteen bits (at eight the rounding of a dimmed picture read as
 * movement).
 *
 * Lucas and Kanade's fit (1981) with the brightness let go. With L the logarithm of the light
 * (over a floor of a twentieth of the film's mean, so black stays black and its noise is not
 * blown up), a window carried by (u, v) and relit reads
 *
 *   L_now − L_was = gain · L − u · ∂L/∂x − v · ∂L/∂y + a smooth change across the window,
 *
 * L and its slopes taken half way between the two frames. The smooth change (SHAPES) is taken out
 * of every term first, and the three numbers left are a least-squares fit; (u, v) is the slide.
 * A patch that brightens under a palm is the gain and the smooth change and no slide.
 *
 * A frame's record: `m` the mean slide of the windows that could be followed, `seen` their share
 * of all the windows, `past` the share of those that slid FAR or further, `change` how much the
 * detail changed between the two frames (the squares of what the fit is asked to explain, summed)
 * and `slide` how much of that the slide explains beyond what the gain alone does.
 */
export function carried(frames) {
  const n = W * H, count = Math.floor(frames.length / n);
  const out = { m: new Float64Array(count), seen: new Float64Array(count), past: new Float64Array(count), change: new Float64Array(count), slide: new Float64Array(count) };
  let total = 0;
  for (let i = 0; i < count * n; i++) total += frames[i];
  const floor = 0.05 * total / Math.max(1, count * n) + 1;
  let was = new Float64Array(n), now = new Float64Array(n);
  const mid = new Float64Array(n), dif = new Float64Array(n), t = new Float64Array(n);
  const L = new Float64Array(n), D = new Float64Array(n), GX = new Float64Array(n), GY = new Float64Array(n);
  const on = new Float64Array(4 * BOWS), pair = new Float64Array(16);
  // The windows, as many as fit inside the filters' two-pixel margin, set evenly in it.
  const x0 = 2 + HALF + ((W - 4 - SIDE) % STEP >> 1), y0 = 2 + HALF + ((H - 4 - SIDE) % STEP >> 1);
  const log = (f, into) => { for (let i = 0; i < n; i++) into[i] = Math.log(frames[f * n + i] + floor); };
  if (count) log(0, was);
  for (let f = 1; f < count; f++) {
    log(f, now);
    for (let i = 0; i < n; i++) { mid[i] = 0.5 * (was[i] + now[i]); dif[i] = now[i] - was[i]; }
    taps(mid, t, SMOOTH, W); taps(t, GX, SLOPE, 1); taps(t, L, SMOOTH, 1);
    taps(mid, t, SMOOTH, 1); taps(t, GY, SLOPE, W);
    taps(dif, t, SMOOTH, W); taps(t, D, SMOOTH, 1);
    let sum = 0, windows = 0, seen = 0, past = 0, change = 0, slide = 0;
    for (let cy = y0; cy + HALF < H - 2; cy += STEP) for (let cx = x0; cx + HALF < W - 2; cx += STEP) {
      on.fill(0); pair.fill(0);
      for (let j = 0, c = 0; j < SIDE; j++) {
        const at = (cy - HALF + j) * W + cx - HALF;
        for (let i = 0; i < SIDE; i++, c++) {
          const l = L[at + i], gx = GX[at + i], gy = GY[at + i], d = D[at + i];
          for (let k = 0; k < BOWS; k++) {
            const p = SHAPES[k * CELLS + c];
            on[k] += l * p; on[BOWS + k] += gx * p; on[2 * BOWS + k] += gy * p; on[3 * BOWS + k] += d * p;
          }
          pair[0] += l * l; pair[1] += l * gx; pair[2] += l * gy; pair[3] += l * d;
          pair[5] += gx * gx; pair[6] += gx * gy; pair[7] += gx * d;
          pair[10] += gy * gy; pair[11] += gy * d; pair[15] += d * d;
        }
      }
      windows++;
      // Each pair of fields with the smooth shapes taken out of both.
      const left = (a, b) => { let s = pair[a * 4 + b]; for (let k = 0; k < BOWS; k++) s -= on[a * BOWS + k] * on[b * BOWS + k] / SHAPE_SQ[k]; return s; };
      const detail = left(1, 1) + left(2, 2);
      if (detail < DETAIL * CELLS) continue;
      seen++;
      const ll = left(0, 0) + 1e-12, lx = -left(0, 1), ly = -left(0, 2), slip = SLIP * detail, xx = left(1, 1) + slip, xy = left(1, 2), yy = left(2, 2) + slip;
      const rl = left(0, 3), rx = -left(1, 3), ry = -left(2, 3);
      // Three equations in the gain and the slide, by Cramer's rule.
      const det = ll * (xx * yy - xy * xy) - lx * (lx * yy - xy * ly) + ly * (lx * xy - xx * ly);
      const u = (ll * (rx * yy - xy * ry) - rl * (lx * yy - xy * ly) + ly * (lx * ry - rx * ly)) / det;
      const v = (ll * (xx * ry - rx * xy) - lx * (lx * ry - rx * ly) + rl * (lx * xy - xx * ly)) / det;
      const far = Math.hypot(u, v);
      if (far < FAR) sum += far; else { sum += FAR; past++; }
      // What the whole fit explains of the change (its gain from the first equation), less what a gain alone would: the slide's part.
      const gain = (rl - lx * u - ly * v) / ll;
      change += left(3, 3);
      slide += Math.max(0, gain * rl + u * rx + v * ry + slip * (u * u + v * v) - rl * rl / ll);
    }
    out.m[f] = seen ? sum / seen : 0; out.seen[f] = seen / windows; out.past[f] = seen ? past / seen : 0; out.change[f] = change; out.slide[f] = slide;
    [was, now] = [now, was];
  }
  return out;
}

const mean = (a) => a.reduce((s, x) => s + x, 0) / (a.length || 1);
/** The mean movement between two times, or null where the film has no such frames. Frame f holds the movement from f−1 to f, so the first frame past a time is the first that can show what happened at it. */
const between = (m, from, to) => {
  const a = Math.ceil(from * FPS - 1e-6), b = Math.ceil(to * FPS - 1e-6);
  return a < 1 || b > m.length || b <= a ? null : mean(Array.from(m.subarray(a, b)));
};

/** The hits that have a quiet before them and frames on both sides: a hit nearer than MIN_GAP behind another is left out. */
const counted = (m, hits, all) => hits.filter((t) => !all.some((u) => u < t - 1e-6 && u > t - MIN_GAP) && between(m, t - BEFORE, t) !== null && between(m, t, t + AFTER) !== null);

/** After against before, summed over the hits (a ratio of sums, each over STILL, so one still frame cannot make a hit infinite). */
export function lift(m, hits, all) {
  let before = 0, after = 0, n = 0;
  for (const t of counted(m, hits, all)) { before += between(m, t - BEFORE, t); after += between(m, t, t + AFTER); n++; }
  return { n, x: n ? (after + n * STILL) / (before + n * STILL) : NaN };
}

/**
 * Of what the hits add to the change in the picture's detail, the share that is a slide: the
 * slide's part of the change after the hits less its part before them, over the change after
 * less the change before. NaN where the hits add under a fifth to the change: nothing to share out.
 */
export function slid(c, hits, all) {
  let was = 0, is = 0, slidWas = 0, slidIs = 0;
  for (const t of counted(c.m, hits, all)) {
    was += between(c.change, t - BEFORE, t); is += between(c.change, t, t + AFTER);
    slidWas += between(c.slide, t - BEFORE, t); slidIs += between(c.slide, t, t + AFTER);
  }
  return is > 1.2 * was ? Math.max(0, Math.min(1, (slidIs - slidWas) / (is - was))) : NaN;
}

/**
 * The hits a film is read at. A clap heard within WITH_CLAP of a beat is that beat's clap, one
 * hit, and is timed from whichever was heard first: a clap layered a twentieth of a second behind
 * its kick otherwise had the kick's movement in its own "before" and read 1.00 where every kick
 * moved the picture alike (the review of 2026-12-24). None before SETTLE.
 */
function parted({ beats, claps }) {
  const from = (list) => list.filter((t) => t >= SETTLE);
  const plain = from(beats).filter((t) => !claps.some((c) => Math.abs(c - t) < WITH_CLAP));
  const clapped = from(claps).map((c) => Math.min(c, ...beats.filter((t) => Math.abs(c - t) < WITH_CLAP)));
  return { plain, clapped, all: [...plain, ...clapped].sort((a, b) => a - b) };
}

/**
 * A film's row from its record (`carried`) and its hits. `clapOverBeat` is the clap's lift over
 * the plain beat's, each against its own moment before: the movement after a clap over the
 * movement after a beat read a song's sections where the claps are all in the drop and the drop
 * moves three times as fast (2.93 for a plate that only drifts; the review of 2026-12-24).
 * `unread` says why a film has no row: fewer than HITS_LEAST hits heard, or under SEEN_LEAST of
 * its windows with anything in them to follow, where every ratio would print 1.00 like a picture
 * that ignores the music.
 */
export function read(c, hits) {
  const { plain, clapped, all } = parted(hits);
  const beat = lift(c.m, plain, all), clap = lift(c.m, clapped, all), any = lift(c.m, all, all);
  const shared = c.change ? { beatSlide: slid(c, plain, all), clapSlide: slid(c, clapped, all) } : {};
  const followed = c.seen ? mean(Array.from(c.seen.subarray(1))) : 1;
  // How much of what is followed slid past FAR in the frames after a hit, where the measure reads short.
  const past = c.past ? mean(counted(c.m, all, all).map((t) => between(c.past, t, t + AFTER))) : 0;
  const unread = any.n < HITS_LEAST ? `${any.n} hits heard in it, too few to read` : followed < SEEN_LEAST ? `only ${(100 * followed).toFixed(0)}% of it has detail to follow` : undefined;
  return { beats: beat.n, claps: clap.n, beat: beat.x, clap: clap.x, all: any.x, hits: any.n, clapOverBeat: clap.x / beat.x, ...shared, moves: mean(Array.from(c.m)), followed, past, ...(unread ? { unread } : {}) };
}

const f2 = (x) => (Number.isFinite(x) ? x.toFixed(2) : 'n/a');
const pc = (x) => `${(100 * x).toFixed(0)}%`;
const lifted = (x, n, share) => `${f2(x)}x (${n}${Number.isFinite(share) ? `, ${pc(share)} a slide` : ''})`;
const row = (r) => `beat ${lifted(r.beat, r.beats, r.beatSlide)}, clap ${lifted(r.clap, r.claps, r.clapSlide)}, all ${f2(r.all)}x (${r.hits}), clap over beat ${f2(r.clapOverBeat)}, carried ${(100 * r.moves * FPS / W).toFixed(2)}% of its width a second`
  + `${r.followed < 0.9 ? `, ${pc(r.followed)} of it followed` : ''}${r.past >= 0.02 ? `, ${pc(r.past)} of it past ${FAR} pixels a frame on a hit` : ''}`;
/** The mean movement at each frame from 0.2 s before a hit to 0.4 s after, thousandths of a pixel. */
const track = (m, hits) => Array.from({ length: 19 }, (_, k) => {
  const at = hits.map((t) => Math.ceil(t * FPS - 1e-6) + k - 6).filter((i) => i >= 1 && i < m.length);
  return at.length ? (1000 * mean(at.map((i) => m[i]))).toFixed(0).padStart(5) : '  n/a';
}).join('');

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2), films = args.filter((a) => !a.startsWith('--'));
  if (films.length) {
    const out = [];
    for (const f of films) {
      const ff = (a) => spawnSync('ffmpeg', ['-nostdin', '-v', 'error', '-i', f, ...a, '-'], { maxBuffer: 2 ** 31 - 1 });
      // Both tracks from the film's own time 0: a track that starts late is padded, not read early (a made film whose sound began 0.38 s in read every hit 0.38 s too soon).
      const pic = ff(['-an', '-vf', `fps=${FPS}:start_time=0,scale=${W}:${H}:flags=area`, '-pix_fmt', 'gray16le', '-f', 'rawvideo']);
      const snd = ff(['-vn', '-af', 'aresample=async=1:first_pts=0', '-ac', '1', '-ar', String(SR), '-f', 'f32le']);
      if (pic.status !== 0 || snd.status !== 0 || !snd.stdout.length) { console.log(` FAIL  ${basename(f)}: ${String(pic.stderr) + String(snd.stderr) || 'no sound in it'}`); process.exitCode = 1; continue; }
      const pcm = new Float32Array(snd.stdout.buffer.slice(snd.stdout.byteOffset, snd.stdout.byteOffset + (snd.stdout.length & ~3)));
      const grey = new Uint16Array(pic.stdout.buffer.slice(pic.stdout.byteOffset, pic.stdout.byteOffset + (pic.stdout.length & ~1)));
      const hits = hitsOf(pcm, SR), c = carried(grey), r = { film: basename(f), ...read(c, hits) };
      out.push(r);
      // A film with nothing to read is a failed reading, not a picture that ignores its music.
      if (r.unread) process.exitCode = 1;
      if (args.includes('--json')) continue;
      console.log(r.unread ? ` FAIL  ${r.film}: ${r.unread}` : `${r.film.padEnd(38)} ${row(r)}`);
      if (args.includes('--track') && !r.unread) {
        const { plain, clapped } = parted(hits);
        console.log(`${''.padEnd(38)} round a clap ${track(c.m, clapped)}`);
        console.log(`${''.padEnd(38)} round a beat ${track(c.m, plain)}`);
      }
    }
    if (args.includes('--json')) console.log(JSON.stringify(out, null, 1));
  } else {
    let failed = 0;
    const check = (name, ok, detail) => { if (!ok) failed++; console.log(`${ok ? ' ok ' : ' FAIL'}  ${name} — ${detail}`); };
    const near = (x, to, by) => Math.abs(x - to) <= by;

    // ── The ear, against the song's own times ──
    const song = arrange({ bpm: 120, sections: [{ kind: 'verse', bars: 8 }, { kind: 'drop', bars: 8 }], seed: 1 });
    const heard = hitsOf(song.pcm, SR), { truth } = song;
    const inFill = (t) => truth.fills.some((f) => t > f - 1e-6 && t < f + 2 * truth.beat - 1e-6);
    const kicks = truth.beats.filter((t) => !inFill(t));
    const snares = truth.beats.filter((t, i) => !inFill(t) && truth.beatInBar[i] % 2 === 1);
    const plains = truth.beats.filter((t, i) => !inFill(t) && truth.beatInBar[i] % 2 === 0);
    // How long after a true hit the ear's nearest report of it comes, or Infinity where it has none from 0.02 s before it to 0.1 s after.
    const late = (t, list) => Math.min(Infinity, ...list.map((h) => h - t).filter((d) => d > -0.02 && d < 0.1));
    const settled = (list) => list.filter((t) => t >= SETTLE);
    const plainLate = settled(plains).map((t) => late(t, heard.beats)), snareLate = settled(snares).map((t) => late(t, heard.claps));
    const plainHeard = plainLate.filter((d) => d <= 0.05).length, falseClaps = settled(plains).filter((t) => Number.isFinite(late(t, heard.claps))).length;
    // What the ear reports where the song has no drum: outside the fills (whose sixteenths are real snares), nothing true within 0.05 s before it.
    const reports = settled([...heard.beats, ...heard.claps]).filter((h) => !inFill(h) && !inFill(h - 0.05));
    const stray = reports.filter((h) => !truth.beats.some((t) => h - t > -0.02 && h - t <= 0.05)).length;
    check('the ear hears the song it is judged with: every backbeat as a clap and at least 85 in 100 of the other kicks as a beat, within 0.05 s of where they are, and little that is not there',
      snareLate.length > 25 && Math.max(...snareLate) <= 0.05 && plainLate.length > 25 && plainHeard >= 0.85 * plainLate.length && falseClaps <= plainLate.length / 4 && stray <= reports.length / 10,
      `${snareLate.length} backbeats, the latest ${Math.max(...snareLate).toFixed(3)} s behind; ${plainHeard} of ${plainLate.length} other kicks; a clap heard on ${falseClaps} of those; ${stray} of ${reports.length} reports where the song has no drum`);

    // ── The windows round a hit, on a made track ──
    {
      // Movement of 1 a frame, and 3 for the tenth of a second from `lag` after each hit; hits two seconds apart on whole frames.
      const hits = [5, 7, 9, 11], made = (lag) => { const m = new Float64Array(13 * FPS).fill(1); for (const t of hits) for (let k = 0; k < 3; k++) m[Math.round((t + lag) * FPS) + k] = 3; return m; };
      const at = (lag) => lift(made(lag), hits, hits).x, want = { 0: 2, 0.1: 2, 0.2: 1, [-0.1]: (1 + STILL) / (3 + STILL) };
      const got = Object.keys(want).map(Number).sort((a, b) => a - b).map((lag) => [lag, at(lag)]);
      check('a burst of movement counts in the 0.2 s after its hit, not later, and against the hit when it comes in the 0.1 s before',
        got.every(([lag, x]) => near(x, want[lag], 0.01)), got.map(([lag, x]) => `${lag} s after: ${f2(x)}x (${f2(want[lag])})`).join(', '));
    }

    // The films are the song's first 15 s, up to its first fill: eleven backbeats and eleven other kicks past SETTLE, two seconds a film to read.
    const count = 15 * FPS, SHOW_LAG = 1 / FPS;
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
    // The drift is at a pace that is no whole number of pixels a beat: at 6 a second the square's edge met each hit at the same place between two pixels, and the drift alone read 1.08x on the clap.
    const DRIFT = 6.7;
    // Eased out over a tenth of a second from when a show would answer the hit, as a press or a paddle moves the liquid, over a drift that is always there.
    const pushes = (hits, px, drift = DRIFT) => (t) => drift * t + hits.reduce((s, h) => s + (t > h + SHOW_LAG ? px * Math.min(1, (t - h - SHOW_LAG) / 0.1) : 0), 0);
    const flash = (t) => 1 + 0.6 * snares.reduce((s, h) => s + (t >= h + SHOW_LAG ? Math.exp(-(t - h - SHOW_LAG) / 0.08) : 0), 0);
    const on = (buf, hits = heard) => read(carried(buf), hits);

    // ── A square: what moved it, a clap or a kick ──
    const clap = on(draw(pushes(snares, 3))), beat = on(draw(pushes(plains, 3)));
    const drift = on(draw((t) => DRIFT * t)), lamp = on(draw((t) => DRIFT * t, flash)), still = on(draw(pushes(snares, 3, 0)));
    check('a square pushed on the backbeats alone reads on the clap and not on the beat', clap.claps >= 10 && clap.beats >= 10 && clap.clap > 2 && near(clap.beat, 1, 0.2) && clap.clapOverBeat > 2, row(clap));
    check('one pushed on the kicks that have no backbeat reads on the beat and not on the clap', beat.beat > 2 && near(beat.clap, 1, 0.2) && beat.clapOverBeat < 0.5, row(beat));
    check('one that only drifts reads on neither', near(drift.beat, 1, 0.1) && near(drift.clap, 1, 0.1), row(drift));
    check('and a lamp flashed on the backbeats is not movement', near(lamp.clap, 1, 0.1) && near(lamp.beat, 1, 0.1), row(lamp));
    check('one that stands still but for the push on the backbeat reads many times, not 1.00', still.clap > 5 && near(still.beat, 1, 0.2), row(still));
    {
      // Every kick pushes it alike, and the claps are heard a twentieth of a second behind their kicks.
      const layered = { beats: kicks.map((t) => t + SHOW_LAG), claps: snares.map((t) => t + SHOW_LAG + 0.05) };
      const r = on(draw(pushes(kicks, 3)), layered);
      check('pushed alike on every kick, a clap heard 0.05 s behind its kick reads as its kick does', r.clap > 2 && r.beat > 2 && near(r.clapOverBeat, 1, 0.1), row(r));
    }

    /*
      A marbled plate under a palm, as a press on the glass is: the liquid within the palm's reach
      pushed out from its middle by `push` of the way and let back, the patch under the palm lit
      by `glow` more while it is down, or its dye thinned by `thin` (light through dye falls as
      the exponential of how much there is). The marbling is a few bent sines, `broad` times as
      broad; at 1 a window holds several veins of it, at 6 about half of one.
    */
    const marble = (x, y) => 0.5 + 0.25 * Math.sin(x / 1.1 + 2 * Math.sin(y / 5.1)) + 0.25 * Math.cos(y / 0.9 + 1.5 * Math.sin(x / 4.3));
    const palm = (t) => snares.reduce((s, h) => s + (t > h + SHOW_LAG ? Math.min(1, (t - h - SHOW_LAG) / 0.04) * Math.exp(-Math.max(0, t - h - SHOW_LAG - 0.04) / 0.12) : 0), 0);
    const plate = ({ push = 0, glow = 0, thin = 0, broad = 1, drift = 2 }) => {
      const buf = new Uint16Array(count * W * H), cx = W / 2, cy = H / 2, R = 38;
      for (let f = 0; f < count; f++) {
        const t = f / FPS, p = palm(t);
        for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
          const dx = i - cx, dy = j - cy, r2 = (dx * dx + dy * dy) / (R * R), bowl = r2 < 1 ? (1 - r2) * (1 - r2) : 0;
          // Pushed out by the palm: what is seen here came from nearer the middle. The slow drift is there whatever the palm does.
          const k = 1 - push * p * bowl, dye = marble((cx + dx * k + drift * t) / broad, (cy + dy * k) / broad);
          buf[f * W * H + j * W + i] = Math.round(256 * (thin ? 200 * Math.exp(-2.2 * dye * (1 - thin * p * bowl)) : 120 * dye * (1 + glow * p * bowl)));
        }
      }
      return buf;
    };
    /** The control: the plain change of the logarithm from frame to frame, which is what a blink is. */
    const plain = (frames) => {
      const n = W * H, c = Math.floor(frames.length / n), out = new Float64Array(c);
      for (let f = 1; f < c; f++) { let s = 0; for (let i = 0; i < n; i++) s += Math.abs(Math.log(frames[f * n + i] + 1) - Math.log(frames[(f - 1) * n + i] + 1)); out[f] = s / n; }
      return out;
    };

    // ── A plate under a palm: pushed, or only lit ──
    const strain = on(plate({ push: 0.08 })), half = on(plate({ push: 0.04 })), broadStrain = on(plate({ push: 0.08, broad: 3 }));
    const pushed = [strain, half, broadStrain];
    check('a marbled plate pushed out a twelfth of the way under a palm on the backbeat reads on the clap, further pushed further, on fine veins and on veins three times as broad, and most of what the clap changes is a slide',
      strain.clap > 1.25 && strain.clapOverBeat > 1.25 && near(strain.beat, 1, 0.1) && half.clap > 1.05 && half.clap < strain.clap - 0.1 && broadStrain.clap > 1.25 && pushed.every((r) => r.clapSlide > 0.6),
      `${row(strain)}; at half the push clap ${lifted(half.clap, half.claps, half.clapSlide)}; on broad veins ${lifted(broadStrain.clap, broadStrain.claps, broadStrain.clapSlide)}`);
    const blinks = [
      ['lit half as bright again', { glow: 0.5 }], ['the same on veins three times as broad', { glow: 0.5, broad: 3 }], ['on veins six times as broad', { glow: 0.5, broad: 6 }],
      ['its dye thinned by half', { thin: 0.5 }], ['thinned by a quarter on veins three times as broad', { thin: 0.24, broad: 3 }], ['thinned by half on veins six times as broad', { thin: 0.5, broad: 6 }],
    ].map(([name, how]) => { const buf = plate(how); return { name, r: on(buf), change: read({ m: plain(buf) }, heard) }; });
    check('and the same plate only brightening under the palm, nothing moved, does not: lit or thinned, fine veins or broad (a plain frame difference reads every one as more movement than a tenth)',
      blinks.every((b) => near(b.r.clap, 1, 0.1) && near(b.r.clapOverBeat, 1, 0.1) && b.change.clap > 1.1),
      blinks.map((b) => `${b.name} ${f2(b.r.clap)}x (plain ${f2(b.change.clap)}x)`).join('; '));

    /*
      What a relight can still pass for: a second pattern in the window that changes by itself.
      The fit has one gain for the window, so rims that darken over veins that do not, or one of
      two dyes brightening, or veins lit until their crests clip to white, leave a change no gain
      explains, and a little of it falls on the slopes and is read as a slide (the review of
      2026-12-24: up to 1.4x on the clap over a slow drift, and many times over a plate that is
      otherwise dead still, since any movement at all is many times none). The row carries what
      tells them from a push: of what the clap adds to the change, the share that is a slide.
    */
    const film = (light) => {
      const buf = new Uint16Array(count * W * H);
      for (let f = 0; f < count; f++) for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) buf[f * W * H + j * W + i] = Math.max(0, Math.min(65535, Math.round(256 * light(i, j, f / FPS))));
      return buf;
    };
    // 150 bubble rims, two to seven pixels across, where a fixed dice puts them.
    const rim = new Float64Array(W * H);
    for (let k = 0, dice = 7, roll = () => (dice = dice * 16807 % 2147483647) / 2147483647; k < 150; k++) {
      const x = roll() * W, y = roll() * H, r = 2 + roll() * 5;
      for (let j = Math.max(0, Math.floor(y - r - 3)); j < Math.min(H, y + r + 4); j++) for (let i = Math.max(0, Math.floor(x - r - 3)); i < Math.min(W, x + r + 4); i++) {
        const d = Math.hypot(i - x, j - y) - r; rim[j * W + i] = Math.max(rim[j * W + i], Math.exp(-d * d / 0.7));
      }
    }
    const veins = (i, j, t) => marble((i + 2 * t) / 3, j / 3), down = (t) => Math.min(1, palm(t));
    const seconds = [
      ['bubble rims darkening over broad veins that drift', (i, j, t) => 120 * veins(i, j, t) * (1 - (0.2 + 0.5 * down(t)) * rim[j * W + i])],
      ['the same over veins that do not move at all', (i, j, t) => 120 * veins(i, j, 0) * (1 - (0.2 + 0.5 * down(t)) * rim[j * W + i])],
      ['one of two dyes brightening', (i, j, t) => 60 * marble(i + 2 * t, j) + 60 * (1 + palm(t)) * marble(200 + j + 2 * t, i)],
      ['broad veins lit until they clip to white', (i, j, t) => Math.min(130, 120 * veins(i, j, t) * (1 + 0.8 * palm(t)))],
    ].map(([name, light]) => ({ name, r: on(film(light)) }));
    check('a second pattern blinking in the window can pass for movement, and the row says it is not: under a fifth of what the clap changes is a slide, where on the pushed plates it is over three fifths',
      seconds.every((b) => b.r.clapSlide < 0.2) && seconds.some((b) => b.r.clap > 1.15),
      seconds.map((b) => `${b.name} ${lifted(b.r.clap, b.r.claps, b.r.clapSlide)}`).join('; '));

    // ── A song's sections are not its claps ──
    {
      // Kicks alone for the first half, a clap on every kick in the second, and a plate that only drifts, three times as fast in the second.
      const turn = 9.25, kicksAt = Array.from({ length: 21 }, (_, k) => 4.5 + k / 2), along = (t) => (t < turn ? 4 * t : 4 * turn + 12 * (t - turn));
      const r = on(film((i, j, t) => 120 * marble(i + along(t), j)), { beats: kicksAt, claps: kicksAt.filter((t) => t > turn) });
      check('a plate that only drifts, faster in the half of the song that has the claps, reads on neither and its clap over its beat is 1', r.beats >= 8 && r.claps >= 8 && near(r.beat, 1, 0.1) && near(r.clap, 1, 0.1) && near(r.clapOverBeat, 1, 0.1), row(r));
    }

    // ── What cannot be read says so ──
    {
      const black = on(film(() => 0)), flat = on(film(() => 90)), deaf = on(plate({ push: 0.08 }), { beats: [], claps: [] });
      check('a black film, a flat one and one with no hits heard in it are not read as a picture that ignores its music', Boolean(black.unread && flat.unread && deaf.unread) && !strain.unread && !drift.unread,
        `black: ${black.unread}; flat: ${flat.unread}; no hits: ${deaf.unread}`);
    }

    // ── The slide is a distance ──
    const speed = (buf) => mean(Array.from(carried(buf).m.subarray(1))) * FPS;
    {
      const speeds = [2, 7.5, 15, 30, 45, 90], got = speeds.map((px) => speed(plate({ drift: px })));
      check('a marbled plate drifting at a known speed is carried that far: to a tenth up to a pixel a frame, to a fifth at one and a half, and no further than two however fast it goes',
        got.every((g, i) => (speeds[i] <= 30 ? near(g / speeds[i], 1, 0.1) : speeds[i] <= 45 ? near(g / speeds[i], 1, 0.2) : near(g / FPS, FAR, 0.05))),
        speeds.map((px, i) => `${px} pixels a second read ${got[i].toFixed(2)}`).join(', '));
    }
    {
      // The same drift on plates a tenth as strong, and on straight stripes under a little grain (three quarters of a grey level in 120 either way).
      let dice = 5; const grain = () => 1.5 * ((dice = dice * 16807 % 2147483647) / 2147483647 - 0.5);
      const faint = (strength, broad) => (i, j, t) => 120 * (0.5 + strength * (marble((i + 7.5 * t) / broad, j / broad) - 0.5));
      const stripes = (going) => (i, j, t) => 120 * (0.5 + 0.4 * Math.sin((i + going * t) / 1.3)) + grain();
      const fine = speed(film(faint(0.1, 1))), broadFaint = speed(film(faint(0.3, 3))), along = speed(film(stripes(0))), across = speed(film(stripes(7.5)));
      check('a faint plate is carried as far as a strong one, and straight stripes as far as they slide across themselves and nowhere along themselves',
        near(fine / 7.5, 1, 0.1) && near(broadFaint / 7.5, 1, 0.1) && near(across / 7.5, 1, 0.1) && along < 0.15,
        `7.5 pixels a second on veins a tenth as strong read ${fine.toFixed(2)}, on broad veins a third as strong ${broadFaint.toFixed(2)}; stripes sliding across themselves ${across.toFixed(2)}, standing still under grain ${along.toFixed(2)}`);
    }
    console.log(failed ? `beatlock: ${failed} failed` : 'beatlock: all ok');
    process.exit(failed ? 1 : 0);
  }
}
