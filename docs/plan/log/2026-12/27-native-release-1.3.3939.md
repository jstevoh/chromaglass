# 13-train-1: native Mac app 1.3.3896, then 1.3.3939 with the website's Stable channel

Ships: none

**13-train-1.** Two native releases in two evenings, no Electron cut.

**1.3.3896**, from `6ca8d102`, went live by `promote=1.3.3896` on 2026-12-26 at 7:01 PM Pacific. It
replaces 1.3.3739 of 2026-12-25 and carries what that one was shipped without: the ferrofluid repair
(#2379, #2413), the plate helper that no longer dies when the picture changes size (#2372), sign-in in
one browser tab (#2329, #2374), the remote over a USB-C cable (#2364) and Settings clear of Record and
Blackout (#2339). Read on the MacBook Pro before the promote, films of 30 seconds from the web build
of the same commit:

| | 1.3.3739's commit | 1.3.3896's commit |
|---|---|---|
| Ferro Paint, mean brightness | 0.009 | 0.207 |
| Ferro Paint, near black | 98.1% | 48.3% |
| Magnet Garden, mean brightness | 0.044 | 0.254 |
| Magnet Garden, near black | 89.7% | 34.1% |

Clear took Cyberpunk Neon from 0.371 to 0.000 and Acid Trip from 0.327 to 0.024: its oil beads stayed
behind as a few dim dots.

**1.3.3939**, from `b48228e8`, went live by `promote=1.3.3939` on 2026-12-27 at 11:42 AM Pacific, and Stable
went to the same commit at 11:46 AM.
It takes the place of the Tuesday train. It carries a logo of one's own, the watermark and a poured
picture on the Metal plate (#2427), a picture that lands level on a turned dish (#2434), the quieter
bubbles (#2435, #2441, #2419), Fine Edges (#2263), nine asks for a lost GPU (#2447), and above all
the public update address (#2446).
Stable goes with it, from `c9530545`: 535 commits, for the help page and the download button.

What was read before the promote:

- The full sweep of `b48228e8` (run 52009078229), line by line against the two before it: one new
  fault, `deskreach` (47a-3, below). `live`'s codec frame read 32 ms against its 30 and passed on a
  second run, 51 of 51. Nine labs had run out of time and were run again in the cloud with longer
  limits: filmgrid, marangonidrop, soapbreak, bubblelevel, backfoam (plate), oilspeckle, bubblecarry, airedge and foamlight (cords), all nine green.
- On the MacBook Pro: checksums, signature, notarization, staple, version and update address; the app
  opens to the sign-in screen and quits in a second; the repaired `dawn.node` lived 20 of 20
  `dawnmaps` runs where the stock one died 10 of 10, and 12 of 12 `helperlives` launches (111,099 frames).
- Clear and the films read as 1.3.3896's do: 0.371 to 0.000 and 0.326 to 0.024; Ferro Paint 0.204 and
  48.5% near black, Magnet Garden 0.258 and 33.0%.
- **37x-12e-i**, on Metal: a picture poured with the dish at 0, 60, 150 and -59 degrees stood -2, 0,
  -3.5 and -2 degrees off level half a second later. The same measure read 58.5 before the repair.

**37x-12e**, read at `8709370a` with a made-up logo: it pours mid-dish in its own colours, Logo keep
holds it and lets it go as it should, the rods take it 0.05 s after a Go, the helper's stdin takes the
whole line, and the watermark stands upright and sharp. What is left of that reading is in its needs file.

What was not read: anything past the sign-in screen, an installed copy taking the update across the
change of address, and a three hour run of this commit. The way back is `promote=1.3.3896` for the
app and `promote=c953054534c4a10165c7571bf080976c4c567eeb` for Stable.

This entry was written on the day and landed a week late. What it found has since been settled or filed
in other entries: 13-native-9e, the box a still is poured into (37x-12e-l), the
reveal check's control (37x-12e-r), the Fine Edges dial (47a-3, #2504) and the beads Clear left behind.

## Found
Nothing that is not filed already.
