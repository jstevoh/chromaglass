# joinpace shows it measures the pace law

Ships: 53-3k-3

**What was missing.** Since 53-3k-1 (#1689), capPaceOf gives every step rate sixty's capillary
spread width, and `npm run joinpace` line 3 holds two drops' join at 30, 60 and 120 steps a second
within 1.05 of each other. Nothing showed that line 3 would go red without the law: a band that
passes either way measures nothing.

**What changed.** joinpace now builds a second lab whose capPaceOf answers 1 (an esbuild plugin,
LAW_OFF, inside `scripts/joinpace.mjs`; no source file and no setting changes, so it can never
ship). It runs sixty and thirty there with the same plate and seconds as the plain lab. New line 5
asks that the control bundle differs from the plain one, that its sixty joins as the plain lab's
does (within 1%, since at sixty the law already answers 1), and that its thirty joins and falls
outside line 3's band.

**Numbers** (cloud lab, SwiftShader, 5/5 ok, 7 min 21 s):

| | sixty | thirty | 30/60 |
|---|---|---|---|
| with the law (line 3) | 0.765 s | 0.790 s | 1.032 |
| law off (line 5) | 0.765 s (1.0000 of plain) | 0.918 s | 1.200 |

Lines 1 to 4 unchanged: 120 0.756 s, 60/120 1.013, tension off 0.000, stepped arm 2.023 of 60's.

## Notes

- **53-3k** the check grows from about 5 to about 7.5 minutes (a second lab build and two more
  runs); its timeout in `scripts/checks.json` is 15, so its `minutes` there (5) is a little low.
  checks.json was left alone while #1651 holds it; the next PR there can read it again.
