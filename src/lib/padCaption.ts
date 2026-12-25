/**
 * Where a pad's caption may break, so that a name wider than its pad shows
 * whole on two lines instead of losing its end to an ellipsis (PLAN 55-47d).
 *
 * The phone's pads are 44.5 px cells at 390 px, the swatch inside them 40.5
 * px, and a caption at 12 px (the phone's floor for any label) has about 38
 * px of it. Measured on the three layouts on 2026-12-23: Splatter, Streak,
 * Alcohol, Orange and Ferrofluid were cut ("Spla…"), three to a layout, on
 * the pads and on the Track Select row under them. A smaller size would fit
 * them and break the floor; a shorter name would teach a performer a second
 * name for the same tool; so the name stays whole and breaks where a reader
 * expects a word to break, at a syllable, with a hyphen drawn only when the
 * line does break there (a soft hyphen, U+00AD, which CSS's default
 * `hyphens: manual` honours in every browser).
 *
 * The syllables come from the plain rules a typesetter uses for English, not
 * a dictionary, because the names are the app's own (tools, liquids, the
 * palette) and a dictionary for forty words would be a second list to keep:
 * between two vowels, one consonant goes with the next syllable (Al-co-hol),
 * two are split between them (Splat-ter), and a run keeps whole the cluster
 * that can begin an English syllable (Fer-ro-fluid, Ul-tra-marine). Digraphs
 * that sound as one consonant are never split (Gra-phite). A final e after
 * anything but l is silent and makes no syllable (Glyce-rine, not -ri-ne),
 * and no break leaves fewer than two letters before it or three after it,
 * so nothing reads as a stray "O-" or "-ge". Where the one-consonant rule
 * would leave a lone first letter, the consonant stays with it (Or-ange,
 * Em-erald), and no syllable is a lone letter. A word with no break (Streak) is short enough to fit, and
 * `npm run fingertargets` measures that every caption the pads draw is
 * whole inside its swatch, so a new name that is neither fails there.
 */
const SOFT = '\u00ad';
const ONSETS = new Set([
  'bl', 'br', 'cl', 'cr', 'dr', 'fl', 'fr', 'gl', 'gr', 'pl', 'pr', 'sc', 'sk', 'sl', 'sm', 'sn',
  'sp', 'st', 'sw', 'tr', 'tw', 'str', 'spr', 'spl', 'scr', 'thr', 'chr', 'phr', 'sch', 'shr',
]);
/** Two letters that sound as one consonant: they move together, before the next vowel. */
const DIGRAPHS = new Set(['ch', 'ph', 'sh', 'th', 'wh', 'qu']);
/** Two letters that close the syllable before them: a break goes after them. */
const CLOSERS = new Set(['ck', 'ng', 'gh']);

function vowelAt(w: string, i: number): boolean {
  const c = w[i];
  if (!/[aeiouy]/.test(c)) return false;
  if (c === 'y' && i === 0) return false;
  if (c === 'e' && i === w.length - 1 && i > 0 && w[i - 1] !== 'l') return false;
  return true;
}

/** Index before which a consonant run w[a..b) between two vowels breaks, or -1. */
function splitRun(w: string, a: number, b: number): number {
  const run = w.slice(a, b);
  if (run.length === 1) return a;
  if (run.length === 2 && DIGRAPHS.has(run)) return a;
  if (run.length === 2 && CLOSERS.has(run)) return b;
  // The whole run goes to the next syllable only as a stop or f before l or r (Fer-ro-fluid,
  // Ul-tra-): other onsets such as st are split, as typesetters split them (Mis-ter).
  if (run.length <= 3 && ONSETS.has(run) && /[lr]$/.test(run)) return a;
  for (let k = Math.min(3, run.length - 1); k >= 2; k--) if (ONSETS.has(run.slice(-k))) return b - k;
  const cut = b - 1;
  if (DIGRAPHS.has(w.slice(cut - 1, cut + 1)) || CLOSERS.has(w.slice(cut - 1, cut + 1))) return cut - 1;
  return cut;
}

/** The word with a soft hyphen at each syllable break; words under six letters are left whole. */
export function softBreaks(word: string): string {
  if (word.length < 6 || !/^[A-Za-z]+$/.test(word)) return word;
  const w = word.toLowerCase();
  const cuts: number[] = [];
  let i = 0;
  while (i < w.length && !vowelAt(w, i)) i++;
  while (i < w.length) {
    while (i < w.length && vowelAt(w, i)) i++;
    const a = i;
    while (i < w.length && !vowelAt(w, i)) i++;
    if (i >= w.length) break;
    let at = splitRun(w, a, i);
    if (at < 2 && i - a === 1) at = a + 1;
    if (at >= 2 && w.length - at >= 3 && at - (cuts[cuts.length - 1] ?? 0) >= 2) cuts.push(at);
  }
  let out = '';
  let from = 0;
  for (const c of cuts) { out += word.slice(from, c) + SOFT; from = c; }
  return out + word.slice(from);
}

/** A caption with every word given its breaks. */
export const padCaption = (text: string): string => text.split(' ').map(softBreaks).join(' ');
