# Three checks that could not finish: surface, lampzero, lavaround

Ships: 52-8e, 53-16g, 53-16h, 18g-8h

**`npm run surface` (52-8e) was red for two reasons, one in the app and one in the check.** Line (f)
sets a disc of dye on a tilted water surface and asks for the shift Snell's law gives. It read
-0.258 px against +0.288 from 18l-8a on (e104b5d9, where a colour's depth began to follow the gap;
+0.284 the commit before) and -0.402 px once 19ak-74e (9c6c9ee4) landed; line (c)'s held front disc
read 0.025 px against a bar of 0.02 as well, so main was 12/14.

- *The app.* The light a steep path loses at the pupil, and Dark Field's ring on the back plate,
  scale the bend by the share of the dye's slope that a bubble's hole leaves: the normal's slope over
  the dye's. Under Physical that normal had already been replaced by the water surface's, so the share
  was a ratio of two unrelated slopes. Beside a disc on a tilted surface it came to a few hundredths and
  the loss switched off: a bright ring about 12 px wide round the dye, green 222 of 255 where the open
  plate beside it and the same plate in Classic read 156. Each plate now keeps the dye's own normal for
  those two reads (`layer0.ts`, `phaseChem.ts`, `layer1.ts`). Classic draws what it drew.
- *The check.* The tilted top shades the empty ground from 156 to 254 levels, and Physical's tone curve
  draws that shading differently from Classic's, so a disc's middle read off the raw picture moves
  0.117 px between two pictures with the same geometry. The check now photographs the empty ground too and reads
  each disc as the light it takes away from it. Two pictures with the same geometry then read 0.000.

| `npm run surface` | main | the app's fix alone | both |
|---|---|---|---|
| (c) held, front disc (bar 0.02 px) | 0.025 | 0.025 | 0.000 |
| (f) front disc (Snell 0.288 px, ±20%) | -0.402 | +0.178 | +0.305 |
| (f) blue past red (Cauchy 0.258 px, ±20%) | red | 0.255 | 0.273 |
| lines green | 12/14 | 12/14 | 14/14 |

No bar moved. The new reading on the old shader still fails (about -0.605 px), so it does not hide
the app's fault. `--control=flat` is red on 8 lines and `--control=mirror` on 4, the lines each names. The held line also asks now that each disc weigh between half and twice Classic's and that the bright ground be Physical's (32 levels under Classic's), since a black frame would have read as an unmoved disc.

**`npm run lampzero` (53-16g) died of its own answer's size, not of the machine.** `everyLook` handed
all 66 looks' pixels back from one `page.evaluate` as plain numbers. Chromium's protocol refuses a value
that large ("Object is too large to be returned by value"; eight 512² pictures pass, ten do not), and
Playwright prints that refusal as "Execution context was destroyed". The page was alive throughout. Each
look now comes back by itself, as base64. A cloud session finishes: 4/4 in 13 minutes, all 66 looks at
lamp 0 byte for byte what they were.

**`npm run lavaround` (53-16h, and 18g-8h, the same fault filed twice) was already repaired** by the
42a-10 work of 12-23: the guard control names both live guards by the line under each. Checked here
without running the lamp: each of the check's five control lines is found exactly once in today's source.

**`npm run backfoam`'s control follows the shader line.** Its "before" build finds the back ring's light
in `layer1.ts` by its text, and that text now reads `dyeNormal1`, so the control's find string moved with
it (no bar moved). Run whole, the check finishes with four red lines, and they are main's: see Found.

## Found
- **47b-11h** (M, open): *The back foam's law is red on main, and the nightly cannot say so.* Lab34 stops at
  its 30-minute limit (12-24 and 12-25) before the check prints a law line. Run whole in a cloud session it finishes, red
  on four: at Light 0 the racked picture has 0.01% of its channels at white; at Light 1 the under picture's
  correlation is 0.9784 (bar 0.98), the box fit's error 0.204 (bar 0.06; 0.027 on 12-17) and the swap 0.334
  against 0.394 and 0.359. Light 1's five under pictures are the same to the byte with this PR's shader and
  without it. Something between 12-17 and 12-25 moved them; 52-4b's per-band back lights (#2031), whose
  fringe a plain box does not model, is the first place to look (not tested). The check also needs its
  labs split so that it ends inside its limit.

## Notes
- **52-8e**: any look under Physical with dye on a sloping surface loses the bright ring round the dye's edge.
- **53-16g**: a check that brings back about ten 512² pictures or more in one `page.evaluate` as plain numbers will die the same way.
