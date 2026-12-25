# 45a-15: how much of the lamp should show under a moiré sheet's ink
Need: owner
Item: 45a-15
Run: `npm run lampink`
Waits: the owner's eye on the seven moiré looks at 0.6 and at full ink, to say whether the bar should sit above the floor, somewhere from 3% to 6.7%
Added: 2026-12-22

The line exists since 2026-12-25 (`scripts/lampink.mjs`): each sheeted look must differ from itself at Lamp Ground 0 by over 3% of the picture. That is a floor, where the lamp is lost, and not a mark for a good picture. It comes from two judged things: the looks `npm run lampjudge`'s gallery judged as not showing their ground differ by 1 to 3%, and in Zoom Tunnel's own frames the blue drop has gone at 2.7% (full ink) and is plain at 6.7% (0.6 ink, as shipped).

What the looks read, shipped first, then with the other ink, on software WebGPU, the front plate alone (Song Groove has a second one, which on black glows over the sheets and would read 22.7% whatever its lamp did):

| look | ships at | shipped | at 0.6 ink | at full ink |
| --- | --- | --- | --- | --- |
| Zoom Tunnel | 0.6 | 6.7% | 6.7% | 2.7% |
| Song Groove | 1 | 8.7% | not read | 8.7% |
| Moiré Star | 1 | 11.4% | 23.6% | 11.4% |
| Colour Press | 1 | 12.5% | not read | 12.5% |
| Moiré Ripple | 1 | 13.3% | 24.2% | 13.3% |
| Moiré Waves | 1 | 13.5% | 24.4% | 13.5% |
| Quasicrystal Garden | 0.6 | 20.4% | 20.4% | not read |

Zoom Tunnel is the only look in that range, so the answer is really about it: leave it, or ask for less ink. It has been off the shelf with Lava Lamp since 2026-12-24 (`src/lib/lavaHold.ts`), so nothing waits on this until it comes back; the lowest look a show can play today is Song Groove at 8.7%. If the owner names a higher bar, raise `FLOOR` in the script; never lower it to fit a look.
