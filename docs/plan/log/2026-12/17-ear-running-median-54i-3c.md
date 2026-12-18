# 54i-3c: the ear's onset thresholds from a second of flux kept in order

Ships: 54i-3c

Each of the ear's seventeen onset detectors holds a frame to the median plus three MADs of its
last second of flux. On the audio clock (54i-3) a second is about 190 hops of 5.33 ms, and the
detector found both numbers by copying its ring and partly sorting the copy twice, every hop.
It now keeps the same second in order beside the ring (`src/lib/slidingMedian.ts`,
`SortedWindow`): one binary-search insert and one or two removals a hop, the median a read, the
MAD the k-th smallest of the two sorted runs of deviations either side of the median (a binary
search of about eight steps). Same thresholds to the bit: `npm run eargc`'s detector lines read
0 disagreements against the old sort at 60, 144 and 400 refreshes a second, across rate changes,
a stall and reset, and a flat source; a scratch fuzz of 598,486 windows (random, ties, all zeros,
mixed scales) agreed with a full sort to the bit.

Measured in node, cloud, 48 kHz: the seventeen detectors 87 → 5 µs a hop (17 detectors on
random flux, 4,500 hops); `npm run onsettime`'s hop 213 → 170 to 176 µs (4.0% → 3.2% of the
hop), 44.1 kHz 209 → 176 to 178 µs (3.6% → 3.1%). Every hit and every dating number on the
click track and the band is unchanged. Garbage per frame: 0.97 → 1.06 KB for the seventeen
(eargc bar unchanged, still boxed numbers, no arrays). Phone and desk share the worklet, so
there is no separate phone path; the phone's own reading is in docs/plan/needs.

## Found

- **54i-3e** (S, Claude, open) The ear's hop after 54i-3c: a CPU profile of `npm run onsettime`
  puts its cost in `AudioFeatures.update`'s own loops over the bins (about half the run's
  samples, the harness's own track rendering included), then the analyser's frame and FFT
  (about a fifth); `candidate` is under 1%. The detectors had been about 40% of the hop, not
  most of it as 54i-3c read. If a phone's hop reads heavy (54i-3b), `update`'s per-bin loops
  are next.

## Notes

- **54i-3**: the brief of 12-17 asked for the ear in an AudioWorklet; that shipped 12-07 (#1317),
  so this thread took its open follow-up 54i-3c. Measuring 54i-3c on a real phone still waits on
  54i-3b (`onsettime -- --app` has no WebKit half); a Mac's node read is the nearest stand-in
  and is in docs/plan/needs.
