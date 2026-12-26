/**
 * Which side of a stereo input the ear listens to (PLAN 14g-1a).
 *
 * The ear is one channel. Until now it was the plain mean of the two sides,
 * taken twice over: by the analyser's own down-mix, and by the worklet's
 * reader. For music in both sides that is right. It is wrong for the two
 * ways a live feed goes in badly. One cable, in one socket of an interface,
 * was heard at half its level (0.354 RMS played, 0.178 heard), because the
 * mean counts the empty socket as half the music. And two sides that are
 * opposites of each other (one plug wired hot for cold, or a balanced pair
 * taken as a stereo one) added up to nothing at all: a full feed, and a still
 * plate.
 *
 * So the mean stays, exactly, for every ordinary feed, and the ear leans to
 * the louder side only when the mean is throwing the music away:
 *
 *   - the other side is empty: 15 dB under the louder one it starts to lean,
 *     at 30 dB it listens to the louder side alone. An open input's hiss
 *     and a mix with one side low both sit clear of that band (a hard-panned
 *     mix is rarely 10 dB lopsided over a whole second). The empty side keeps
 *     the half it had, since nothing on it costs nothing: two microphones, one
 *     a side, and the snare that comes back after ten quiet seconds is heard
 *     from its first hit, not faded in;
 *   - or the sides cancel: their correlation goes under -0.5, and by -0.9 it
 *     listens to the louder side alone. Wide stereo runs from about 0 to 1.
 *
 * Nothing leans in the first second of sound. One window is no evidence: the
 * band this app simulates, split over two sides, opened with a kick in one of
 * them 25 dB over the other, and was even 0.4 s later.
 *
 * Why not always follow the louder side, which is simpler: a drum in one ear
 * and a bass in the other would then lose one of them, and every stereo song
 * would jump as its balance crossed the middle.
 *
 * It is settled here, once, ahead of both ears (`connectSides` hands them the
 * same single channel), so the analyser and the worklet cannot disagree.
 * A mono microphone (every phone's) arrives as two equal sides, whose mean is
 * the microphone itself: nothing changes for it.
 */

/** How long the sides are remembered, s, and how much sound has to be heard before the ear leans at all. */
export const SIDES_TAU_S = 1;
/** How far under the louder side the other is when the ear starts to lean, and when it has let it go, dB. */
export const SIDE_LOW_DB = -15;
export const SIDE_EMPTY_DB = -30;
/** The correlation at which two sides start to count as opposites, and at which they do in full. */
export const SIDES_OPPOSE = 0.5;
export const SIDES_CANCEL = 0.9;
/** A window under this mean square (-70 dBFS) is a rest, and says nothing about the sides. */
export const SIDES_REST = 1e-7;
/** The other side has to be this many times the energy (3 dB) to become the one listened to. */
export const SIDES_SWAP = 2;
/**
 * The lean's own time constant, s. A step of 6 dB would be a click in the
 * samples and a false hit in the onset detectors; over half a second it moves
 * at most 0.3 dB in the 17 ms between two frames.
 * What is left of it: while the level climbs, a note that is struck can be
 * heard under one name more (a snare or a hat beside what it is), three times
 * in the band `npm run earsides` plays and never where nothing was struck.
 * Slower glides, up to 6 s, hear as many.
 */
export const SIDES_GLIDE_S = 0.5;
/** How often the sides are measured, s. The window is 85 ms at 48 kHz, so at any showable frame rate none of the sound goes unread. */
export const SIDES_READ_S = 0.05;
const SIDES_WINDOW = 4096;

const smooth = (from: number, to: number, v: number): number => {
  const t = Math.max(0, Math.min(1, (v - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/** The rule on its own: windows of the two sides in, each side's share of the ear out. */
export class SideBalance {
  private left = 0;
  private right = 0;
  private cross = 0;
  private louderRight = false;
  /** Seconds of sound heard so far, rests left out. */
  private heard = 0;
  /** How far the quieter side is empty, and how far the two are opposites: 0 not at all, 1 wholly. */
  private empty = 0;
  private opposed = 0;

  /** Each side's gain: a half each for the plain mean. Only a side that cancels the other is turned down. */
  get gains(): [number, number] {
    const more = 0.5 + 0.5 * Math.max(this.empty, this.opposed), less = 0.5 - 0.5 * this.opposed;
    return this.louderRight ? [less, more] : [more, less];
  }

  /** `dt` seconds on, the last of both sides' samples. Returns whether the window was heard (a rest is not). */
  hear(left: Float32Array, right: Float32Array, dt: number): boolean {
    const n = Math.min(left.length, right.length);
    if (n === 0) return false;
    let ml = 0, mr = 0, ll = 0, rr = 0, lr = 0;
    for (let i = 0; i < n; i++) {
      const l = left[i], r = right[i];
      ml += l; mr += r; ll += l * l; rr += r * r; lr += l * r;
    }
    ml /= n; mr /= n;
    // About its mean: an input stage's DC offset is not sound, and on an empty side it would pass for some.
    const el = Math.max(0, ll / n - ml * ml), er = Math.max(0, rr / n - mr * mr), c = lr / n - ml * mr;
    if (!(Math.max(el, er) > SIDES_REST)) return false;
    const keep = Math.exp(-Math.max(0, dt) / SIDES_TAU_S);
    this.left = this.left * keep + el * (1 - keep);
    this.right = this.right * keep + er * (1 - keep);
    this.cross = this.cross * keep + c * (1 - keep);
    const l = this.left, r = this.right;
    if (!(l + r > 0)) return false;
    if (this.louderRight ? l > r * SIDES_SWAP : r > l * SIDES_SWAP) this.louderRight = !this.louderRight;
    this.heard += dt;
    if (this.heard < SIDES_TAU_S) return true;
    const ratioDb = 10 * Math.log10(Math.max(1e-12, Math.min(l, r) / Math.max(l, r)));
    this.empty = 1 - smooth(SIDE_EMPTY_DB, SIDE_LOW_DB, ratioDb);
    this.opposed = l > 0 && r > 0 ? smooth(SIDES_OPPOSE, SIDES_CANCEL, -this.cross / Math.sqrt(l * r)) : 0;
    return true;
  }
}

/*
  A clipped input, said (PLAN 14g-1c): a set-up check for a show day, where the
  player's volume or the interface's gain is turned until the signal hits the
  converter's ceiling and nothing on screen says so.

  Judged here, on each side before the lean, because the mean of the two halves
  a side that clips alone and would hide it. A clipped wave is flat: several
  samples in a row at full scale, on the same side of zero. One sample there is
  a peak that only just touched, and a signal near half the sample rate swaps
  sign at every sample, so neither is a run. The level is 0.999 of full scale
  (-0.009 dBFS), which a 16-bit full scale (32767/32768) passes.

  What this cannot see: a signal clipped before the converter and then turned
  down (an overdriven preamp, a player that limits below full scale) is flat at
  some lower level, and reads as clean. So the words say "full scale", which is
  what was measured.
*/
export const CLIP_AT = 0.999;
export const CLIP_RUN = 3;
/** How long the warning stands after the last flat top: long enough to read, so one bad hit is not a flicker. */
export const CLIP_HOLD_S = 3;

/** Whether `samples` hold `CLIP_RUN` in a row at full scale on one side of zero. */
function flatTop(samples: Float32Array): boolean {
  let up = 0, down = 0;
  for (let i = 0; i < samples.length; i++) {
    const v = samples[i];
    up = v >= CLIP_AT ? up + 1 : 0;
    down = v <= -CLIP_AT ? down + 1 : 0;
    if (up >= CLIP_RUN || down >= CLIP_RUN) return true;
  }
  return false;
}

export class ClipWatch {
  private held = 0;

  get clipping(): boolean { return this.held > 0; }

  /** `dt` seconds on, the last of both sides' samples. */
  hear(left: Float32Array, right: Float32Array, dt: number): void {
    this.held = flatTop(left) || flatTop(right) ? CLIP_HOLD_S : Math.max(0, this.held - Math.max(0, dt));
  }
}

export interface EarSides {
  /** One channel: what both ears hear. */
  readonly output: AudioNode;
  readonly balance: SideBalance;
  /** Whether either side, as it arrives, is at full scale. */
  readonly clip: ClipWatch;
  /** Once a frame, `dt` seconds since the last: measures the sides now and then, and leans. */
  listen(dt: number): void;
  disconnect(): void;
}

/** Puts the rule between `source` and the ears. Everything after `output` hears one channel. */
export function connectSides(ctx: BaseAudioContext, source: AudioNode): EarSides {
  // Always two sides here: a mono source is copied to both by the "speakers"
  // rule. Without this the splitter would find a mono microphone on its left
  // output only, and call the right one empty. The app asks every input for
  // two channels; an interface that gives more is PLAN 54i-15's.
  const pair = ctx.createGain();
  pair.channelCount = 2;
  pair.channelCountMode = 'explicit';
  pair.channelInterpretation = 'speakers';
  const split = ctx.createChannelSplitter(2);
  const output = ctx.createGain();
  output.channelCount = 1;
  output.channelCountMode = 'explicit';
  source.connect(pair);
  pair.connect(split);
  const sides = [0, 1].map((i) => {
    const gain = ctx.createGain(), meter = ctx.createAnalyser();
    gain.gain.value = 0.5;
    meter.fftSize = SIDES_WINDOW;
    split.connect(gain, i);
    split.connect(meter, i);
    gain.connect(output);
    return { gain, meter, samples: new Float32Array(SIDES_WINDOW), aim: 0.5 };
  });
  const balance = new SideBalance();
  const clip = new ClipWatch();
  let since = 0;
  return {
    output,
    balance,
    clip,
    listen(dt) {
      since += dt;
      if (since < SIDES_READ_S) return;
      for (const s of sides) s.meter.getFloatTimeDomainData(s.samples);
      clip.hear(sides[0].samples, sides[1].samples, since);
      const heard = balance.hear(sides[0].samples, sides[1].samples, since);
      since = 0;
      if (!heard) return;
      balance.gains.forEach((want, i) => {
        const s = sides[i];
        // Only a real move is scheduled: every one of these is an event on the audio thread's timeline.
        const end = want === 0 || want === 0.5 || want === 1;
        if (want === s.aim || (!end && Math.abs(want - s.aim) < 0.01)) return;
        s.aim = want;
        s.gain.gain.cancelScheduledValues(ctx.currentTime);
        s.gain.gain.setTargetAtTime(want, ctx.currentTime, SIDES_GLIDE_S);
      });
    },
    disconnect() {
      source.disconnect();
      for (const n of [pair, split, output, ...sides.flatMap((s) => [s.gain, s.meter])]) n.disconnect();
    },
  };
}
