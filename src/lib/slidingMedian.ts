/**
 * A window of numbers kept in order as they come and go, so its median and its
 * median absolute deviation are read without sorting anything (PLAN 54i-3c).
 *
 * Why: each of the ear's seventeen onset detectors (`OnsetDetector` in
 * `audioFeatures.ts`) holds a frame to a threshold made of the median and the
 * MAD of its last second of flux. Since the ear moved to the audio clock
 * (54i-3) a second is about 190 frames of 5 ms, three times the 60 the page's
 * frame rate gave it, and the detector found both numbers by copying the
 * window and partly sorting the copy, twice, every frame: about 87 µs of the
 * 213 µs a 48 kHz hop cost in node, measured with all seventeen running.
 *
 * Kept in order, a window changes by one insertion and one or two removals a
 * frame, each a binary search and a shift of the numbers above it (a memmove
 * of a few hundred bytes). The median is then a read. The MAD is the median of
 * |x − median|, and that needs no second sort either: the numbers below the
 * median, read downwards, give deviations that only grow, and so do the ones
 * from the median upwards, read upwards. The MAD is the k-th smallest of two
 * sorted runs, which a binary search over how many come from each run finds
 * in about eight steps for a window of 190.
 *
 * To the bit: the detector's threshold must stay the number the sort gave
 * (`npm run eargc` compares them every frame). The median is the same element
 * of the same multiset. Each deviation is the same subtraction, because IEEE
 * subtraction rounds symmetrically, so `m − x` is exactly `|x − m|` when x is
 * below m; and rounding never reverses an order, so the runs really are
 * sorted. The k-th smallest of a multiset is one value however ties fall.
 *
 * Not for NaN: a NaN has no place in an order. Flux is a mean of decibel rises
 * clamped at zero from powers floored at 1e-30, so it is always finite.
 */
export class SortedWindow {
  private sorted: Float64Array;
  /** How many numbers the window holds now. */
  count = 0;

  constructor(capacity = 128) {
    this.sorted = new Float64Array(capacity);
  }

  /** Empties the window; keeps its memory. */
  clear(): void {
    this.count = 0;
  }

  /** Adds x, after any equal numbers already held. Doubles the store when full (no other allocation). */
  insert(x: number): void {
    if (this.count === this.sorted.length) {
      const next = new Float64Array(this.sorted.length * 2);
      next.set(this.sorted);
      this.sorted = next;
    }
    const s = this.sorted;
    let lo = 0, hi = this.count;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (s[mid] <= x) lo = mid + 1; else hi = mid;
    }
    s.copyWithin(lo + 1, lo, this.count);
    s[lo] = x;
    this.count++;
  }

  /**
   * Takes out one number equal to x, which must be held (the detector only
   * removes what its ring says it added). Equal numbers are interchangeable,
   * so which of several goes does not matter.
   */
  remove(x: number): void {
    const s = this.sorted;
    let lo = 0, hi = this.count;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (s[mid] < x) lo = mid + 1; else hi = mid;
    }
    s.copyWithin(lo, lo + 1, this.count);
    this.count--;
  }

  /** The upper middle, `sorted[n >> 1]`: what a partial sort for k = n >> 1 returned. The window must not be empty. */
  median(): number {
    return this.sorted[this.count >> 1];
  }

  /**
   * The (n >> 1)-th smallest of |x − m| over the window, m being `median()`:
   * the same element the sort of the deviations held there.
   *
   * With p = n >> 1 the median sits at p. Run A, of length p, is m − s[p−1−a]
   * (the numbers below it, nearest first); run B, of length n − p, is
   * s[p+b] − m (the median itself first, at 0). Both only grow. Wanted: the
   * (p+1)-th smallest of the two together. Take i from A and p + 1 − i from
   * B; the split is right at the smallest i where A's next is no smaller than
   * the last taken from B, and the answer is the larger of the two last taken.
   */
  mad(m: number): number {
    const s = this.sorted;
    const n = this.count;
    const p = n >> 1;
    const want = p + 1;
    // i ranges over what A can give with B still able to give the rest.
    let lo = Math.max(0, want - (n - p)), hi = p;
    while (lo < hi) {
      const i = (lo + hi) >> 1;
      const aNext = m - s[p - 1 - i];         // A[i]
      const bLast = s[p + want - i - 1] - m;  // B[want − i − 1]
      if (aNext < bLast) lo = i + 1; else hi = i;
    }
    const i = lo, j = want - lo;
    const aLast = i > 0 ? m - s[p - i] : -Infinity;   // A[i − 1]
    const bLast = j > 0 ? s[p + j - 1] - m : -Infinity; // B[j − 1]
    return aLast > bLast ? aLast : bLast;
  }
}
