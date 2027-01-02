/**
 * Where a song answers its own weight: the off-beat, and when it lands.
 *
 * ## What was asked
 *
 * The owner asked for visuals that fall on the beats that matter in the music
 * being played, "certain music styles have emphasis on different beats. Eg
 * reggae". The bar grid hears where the low end comes down (barEvidence.ts)
 * and the press goes there. But a reggae song has two emphases, and the one
 * that names it is not the drum on three: it is the guitar's short chord on two
 * and four, against the drum. A waltz has it on two and three, a rock song in
 * its snare, a house track on the "and" of every beat. A plate that moves only
 * with the low end plays half of the pattern. Nothing listened for the other.
 *
 * ## What it hears
 *
 * Not a style and not an instrument: the half beats of this song's bar where
 * the middle of the band (800 Hz to 3.6 kHz, where a chopped chord's edge, a
 * snare and a stab of keys all are) strikes hard, other than the one its weight
 * is on. An octave lower was tried first and could not do it: a new chord or a
 * bass note's own partials on the one rise there as far as the chop does, and a
 * rock song's snare was no higher than its kick. How far that band rises at each half beat is averaged over the bars,
 * as the low end's is, and a place is an off-beat when its usual rise is at
 * least ANSWERS of the hardest such place's, and well over what a quiet half
 * beat of the song does (OVER_QUIET): a strummed or held part that strikes
 * everywhere alike has no off-beat, and says so by having none.
 *
 * The place the weight is on is never one, however hard the middle strikes
 * there: a one-drop's cross-stick is on three with its kick, and that is the
 * press's moment. This hand's is the gap between the presses. Nor is the beat
 * half a bar on where the low end comes down as hard again (`SECOND`,
 * barGrid.ts): a rock song's or a half-time's second kick is the weight falling
 * twice, and its click reaches up here far enough to be taken for a snare.
 *
 * ## When it lands
 *
 * The places say where to listen, and the sound says when: a hit is the band
 * actually rising there, by HALF_WAY of what it usually does, so a bar the
 * guitarist leaves out is left out on the plate, and nothing here is a clock
 * ticking on through a break. While the grid is unsure of the bar there are no
 * places and no hits: a hand on the wrong beat is worse than a hand at rest.
 *
 * `npm run barweight` asks every style of `scripts/rhythmstyles.mjs`.
 */

/*
  MEET 0.08: a place's usual rise moves by a twelfth of the difference each
  time the bar comes round, so a new verse is learned in about twelve bars and
  one missed chop, or one bass note plucked hard, hardly shows. HEARD 4 bars before a place is believed.
  ANSWERS 0.76 to take a place in and 0.66 to let it go: on the made styles two
  answers that are one part (a chop on two and four, a snare) are within a
  fifth of each other, and what is not one, a reggae bass note on the "and" of
  two whose pluck reaches up here, is 0.5 to 0.7 of them.
  OVER_QUIET 2.5, against the quietest quarter of the bar's half beats: on the
  nine made styles the off-beats stand 4 to 100 times over it.
  FEW: at most half the bar's half beats: more than that is a rhythm part, not
  an answer.
  The live window runs from EARLY before the place to LATE after it, shares of
  a beat; the analyser's own frame is 20 to 40 ms behind the string.
*/
const MEET = 0.08, HEARD = 4, ANSWERS = 0.76, ANSWERS_STILL = 0.66, OVER_QUIET = 2.5, HALF_WAY = 0.5;
const EARLY = 0.1, LATE = 0.24;
const MOST = 8;
/** How far back the band's floor is looked for, seconds: a chord's own attack is inside it, the last half beat is not. */
const FLOOR_S = 0.06, FLOOR_FRAMES = 32;

/** The last off-beat, as a drum's onset is told (`hitSource.ts`). */
export interface Offbeat { at: number | null; last: number }

export class OffbeatEar {
  readonly hit: Offbeat = { at: null, last: 0 };
  /** The half beats of the heard bar that are off-beats, a bit each, in the grid's own numbering; 0 while there are none. */
  places = 0;
  private readonly rise4 = new Float64Array(MOST);
  private readonly heard4 = new Float64Array(MOST);
  private readonly rise3 = new Float64Array(6);
  private readonly heard3 = new Float64Array(6);
  private readonly order = new Float64Array(MOST);
  private rise = this.rise4;
  private top = 0;
  private three = false;
  /** The places as they last stood, for the easier mark a place already in keeps to. */
  private stood = 0;
  private lastHalf = -Infinity;
  private readonly recentT = new Float64Array(FLOOR_FRAMES).fill(-Infinity);
  private readonly recentA = new Float64Array(FLOOR_FRAMES);
  private head = 0;

  /** A new grid: its numbering is another, so what was learned on the old one is let go. */
  forget(): void {
    this.rise4.fill(0); this.heard4.fill(0); this.rise3.fill(0); this.heard3.fill(0);
    this.places = this.stood = 0;
    this.lastHalf = -Infinity;
  }

  /** What another learned of the same bar, in the same numbers, in place of this one's. */
  take(from: OffbeatEar): void {
    this.rise4.set(from.rise4); this.heard4.set(from.heard4); this.rise3.set(from.rise3); this.heard3.set(from.heard3);
    this.places = this.stood = 0;
    this.lastHalf = -Infinity;
  }

  reset(): void {
    this.forget();
    this.hit.at = null; this.hit.last = 0;
    this.recentT.fill(-Infinity);
  }

  /** How far the band rose at the half beat numbered `half`, once each. */
  learn(half: number, rise: number): void {
    this.meet(this.rise4, this.heard4, half, rise);
    this.meet(this.rise3, this.heard3, half, rise);
  }

  private meet(rises: Float64Array, heard: Float64Array, half: number, rise: number): void {
    const m = rises.length, p = ((half % m) + m) % m;
    heard[p]++;
    rises[p] += (rise - rises[p]) * Math.max(MEET, 1 / heard[p]);
  }

  /** The bar as it stands: `beats` in it, and a bit for each half beat the weight is on (0: not known, so no answer to it either). */
  place(beats: number, weight: number): void {
    const three = beats === 3, rises = three ? this.rise3 : this.rise4, heard = three ? this.heard3 : this.heard4, m = rises.length;
    this.rise = rises;
    const was = three === this.three ? this.stood : 0;
    this.three = three;
    this.places = this.stood = 0;
    if (!weight) return;
    let top = 0;
    for (let q = 0; q < m; q++) {
      if (heard[q] < HEARD) return;
      if (!(weight & (1 << q))) top = Math.max(top, rises[q]);
    }
    const order = this.order.subarray(0, m);
    order.set(rises);
    order.sort();
    const quiet = order[m >> 2];
    let places = 0, n = 0;
    for (let q = 0; q < m; q++) {
      const bit = 1 << q;
      if (weight & bit || rises[q] < (was & bit ? ANSWERS_STILL : ANSWERS) * top || rises[q] < OVER_QUIET * quiet) continue;
      places |= bit;
      n++;
    }
    if (n > m / 2) return;
    this.places = this.stood = places;
    this.top = top;
  }

  /**
   * One frame, live: the band's amplitude `a` at `time`, `x` beats on from a
   * beat numbered `beat`.
   */
  listen(time: number, a: number, x: number, beat: number): void {
    let floor = a;
    for (let i = 0; i < FLOOR_FRAMES; i++) if (time - this.recentT[i] <= FLOOR_S && this.recentA[i] < floor) floor = this.recentA[i];
    this.recentT[this.head] = time;
    this.recentA[this.head] = a;
    this.head = (this.head + 1) % FLOOR_FRAMES;
    if (!this.places) return;
    const down = Math.floor(x + EARLY), into = x - down;
    // The beat's own window, or its "and"s: a straight one at a half, a shuffle's at two thirds.
    const and = into > LATE;
    if (and && (into < 0.5 - EARLY || into > 0.67 + LATE / 2)) return;
    const half = 2 * (beat + down) + (and ? 1 : 0), m = this.rise.length, p = ((half % m) + m) % m;
    if (half === this.lastHalf || !(this.places & (1 << p))) return;
    const share = (a - floor) / this.rise[p];
    if (!(share >= HALF_WAY)) return;
    this.lastHalf = half;
    this.hit.at = time;
    // How hard: the place's own usual against the hardest off-beat's, and this one against its usual.
    this.hit.last = Math.min(1, (0.3 + 0.7 * Math.min(1, this.rise[p] / this.top)) * (0.5 + 0.5 * share));
  }
}
