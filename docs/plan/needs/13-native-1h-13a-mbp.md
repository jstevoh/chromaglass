# 13-native-1h-13a: the laptop's plate under the desk, read in the app before and after the fix
Need: mac
Mac: mbp
Item: 13-native-1h-13a
Run: two plain launches from the repo, one on the commit before `25-13-native-1h-13-plate-seen` and one on it, each with the Metal plate on (`CG_METAL_PLATE=1`, `CG_DAWN_NODE` naming a dawn.node, the plate bundle built), a fresh user data folder and its own `TMPDIR`, about 75 s each inside one locked job. For each: copy `chromaglass-plate.json` from that `TMPDIR` after its second write, run `npm run plateseen -- --report <copy>` from the newer tree, and take one screen capture at about 70 s and measure the plate's box in it (mean, brightest, share above 40 of 255). No projector is needed.
Waits: before, the verdict `covered` (by the desk's root) and a box mean of about 11 of 255; after, the verdict `lit` with a lit share of 0.02 or more and a box that holds the plate's picture, with the desk around it unchanged. If the before launch reads `lit` and its capture is lit too, the desk was not what the dark captures of 2026-12-24 saw, and 13-native-1h-13 is open again. The same sitting can read 13-native-1h-13c (which job raised the screen-recording prompt for node) and, with a projector plugged in, the plate beside a lit wall. The wall through a mode change is `13-native-1h-2l-mbp.md`.
Added: 2026-12-25
