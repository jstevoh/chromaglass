/**
 * 13-native-6c-4 for `npm run enginehelper`: the mark and a poured still, sent
 * to the helper as pixels, are drawn and poured on its plate.
 *
 * The Mac app's plate is this helper, on Metal, and until now a picture given
 * on the desk stopped at the page: the logo loaded in Settings was kept for
 * the Reveal logo button alone (37x-12e) and its watermark was on the page's
 * plate and not on the wall, and a still poured from the desk was poured
 * nowhere. Both go across now as their pixels in the `picture` message, which
 * `npm run enginewire` holds byte for byte; this asks what the plate made of
 * them.
 *
 * Both pictures are sent in one session, because a session is half a minute
 * on software Vulkan and they do not meet: the mark is placed by its settings
 * in a band at the frame's top (centre 7/8 of the way up, 0.4 of the frame
 * wide, twice as wide as tall, so 0.2 tall: rows 0.4 to 3.6 of the helper's
 * 16×16 thumbnail, its two halves meeting at the edge of rows 1 and 2), and
 * the still (128×64, 2:1) is fitted to its shape inside 0.62 by 0.56 of the
 * dish (`fitBox` in `src/lib/pourMapBridge.ts`), so it lands at x 0.19 to 0.81
 * and y 0.345 to 0.655, which at the plate's 1.5× draw spans rows 4.3 to 11.7
 * of the 16×16 thumbnail (rows 5 to 10 filled, rows 4 and 11 its edge).
 *
 * Both are pictures with a known answer: a coloured top half and a white
 * bottom half. The mark is a picture laid over the plate, so it must read its
 * own two colours, and its colour is a blue because this plate has none: the
 * first writing used the still's red, and the bare plate in that band read
 * 189/11/50 against the 216/30/40 sent, near enough that a mark never drawn
 * would have been told from a drawn one by its white half alone. The still
 * is the red of a stage gel, as the reveal's logo is. It is dye, so what it reads is what
 * the ink lets through: red takes the green and blue out of the light and
 * white takes them less, the measure the reveal's own lines use. A blot of
 * the right size would pass "something changed", so each is read half by
 * half, and the control is the same session with both turned over, where the
 * halves must change places.
 *
 * That a mark given and turned down shows nothing, and pours nothing, is the
 * reveal's own `logoMark` control (`markMix` 0), which this leans on: with it,
 * the only thing that put these colours in the band is the mark drawn.
 */
import { bytesToB64 } from '../src/engine/messages';

const W = 128, H = 64;
const RED = [216, 30, 40, 255], BLUE = [20, 90, 220, 255], WHITE = [255, 255, 255, 255];
/** How far a mark's half may read from its own colour, and the least the poured halves may differ, in levels. */
export const MARK_WITHIN = 12, STILL_APART = 4, STILL_MOVED = 10;

/** A picture of two halves, rows counted from its first: `colour` over white, or white over it. */
export function halves(colour, colourFirst) {
  const bytes = new Uint8Array(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) bytes.set((y < H / 2) === colourFirst ? colour : WHITE, (y * W + x) * 4);
  return { kind: 'pixels', width: W, height: H, rgba: bytesToB64(bytes) };
}

/**
 * The two sessions. A mark's first row is its top. A still's first row is its
 * bottom: the desk turns it over before it hands it on, because the dish's
 * rows count up (`uprightPicture`, src/lib/videoFlow.ts), and what crosses is
 * what the desk handed on.
 */
export async function pictureRuns(session) {
  const both = (upright) => (at) => [
    { type: 'settings', at: at(), source: 'desk', patch: { markMix: 1, markX: 0.5, markY: 0.875, markScale: 0.4 } },
    { type: 'picture', at: at(), use: 'mark', picture: halves(BLUE, upright) },
    { type: 'picture', at: at(), use: 'image', picture: halves(RED, !upright) },
  ];
  return { pictures: await session(both(true)), picturesFlipped: await session(both(false)) };
}

/** The mean colour of the thumbnail's rows `r0` to `r1` and columns `c0` to `c1`, ends counted. */
const block = (read, r0, r1, c0, c1) => {
  const sum = [0, 0, 0];
  let n = 0;
  for (let row = r0; row <= r1; row++) for (let col = c0; col <= c1; col++) { for (let k = 0; k < 3; k++) sum[k] += read.thumb[(row * 16 + col) * 3 + k]; n++; }
  return sum.map((v) => v / n);
};

export function pictureLines({ line, isLook }, bare, r) {
  const up = r.pictures, down = r.picturesFlipped;
  const reads = up.read && down.read && bare.read;
  const clean = up.faults.length === 0 && down.faults.length === 0;
  const NONE = [NaN, NaN, NaN];
  const markOf = (s) => (reads ? [block(s.read, 1, 1, 6, 9), block(s.read, 2, 2, 6, 9)] : [NONE, NONE]);
  const stillOf = (s) => (reads ? [block(s.read, 5, 6, 4, 11), block(s.read, 9, 10, 4, 11)] : [NONE, NONE]);
  const say = (c) => c.map((v) => Math.round(v)).join('/');
  const from = (c, want) => Math.max(...c.map((v, k) => Math.abs(v - want[k])));
  const [mt, mb] = markOf(up), [ft, fb] = markOf(down), [bt] = markOf(bare);
  line(clean && from(mt, BLUE) <= MARK_WITHIN && from(mb, WHITE) <= MARK_WITHIN && from(ft, WHITE) <= MARK_WITHIN && from(fb, BLUE) <= MARK_WITHIN && from(bt, BLUE) > 4 * MARK_WITHIN,
    `13-native-6c-4: the mark sent as its pixels is drawn over the helper's plate, upright and in its own colours: its blue upper half reads ${say(mt)} and its white lower half ${say(mb)} (sent ${say(BLUE.slice(0, 3))} and ${say(WHITE.slice(0, 3))}, bar: within ${MARK_WITHIN}); control, sent upside down: ${say(ft)} and ${say(fb)}, changed places; the bare plate there reads ${say(bt)} (bar: more than ${4 * MARK_WITHIN} from the blue)`);
  const gb = (c) => (c[1] + c[2]) / 2;
  const [st, sb] = stillOf(up), [ut, ub] = stillOf(down), [pt, pb] = stillOf(bare);
  const moved = Math.min(from(st, pt), from(sb, pb));
  line(isLook(up.read) && clean && moved > STILL_MOVED && gb(sb) - gb(st) > STILL_APART && gb(ut) - gb(ub) > STILL_APART,
    `13-native-6c-4: a still sent as its pixels is poured on the helper's plate, the right way up: under its red upper half the plate reads ${say(st)} and under its white lower half ${say(sb)}, both ${moved.toFixed(1)} levels or more from the bare plate's ${say(pt)} and ${say(pb)} (bar > ${STILL_MOVED}), with ${(gb(sb) - gb(st)).toFixed(1)} more green and blue left under the white (bar > ${STILL_APART}); control, sent upside down: ${say(ut)} and ${say(ub)}, ${(gb(ut) - gb(ub)).toFixed(1)} the other way`);
}
