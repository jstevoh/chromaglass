# 45a-15: a check that the lamp can be seen under the moiré sheets' ink

Ships: none

**45a-15, the check half (2026-12-25)**: the item stays open for the owner's bar (`docs/plan/needs/45a-15-ink-lamp-bar.md`).

`npm run lampink` draws each of the seven moiré looks on its lamp and on the black ground, as printed, and asks that the two differ by over 3% of the picture. `lampzero` stopped asking that on 2026-11-12, when it began dividing by what the sheets pass: at full ink Zoom Tunnel passed it with its lamp all but gone. 3% is the top of the band that `lampjudge`'s judged gallery gave to looks whose ground does not show, and Zoom Tunnel's own frames agree with it: the blue drop is plain at 6.7% (0.6 ink, as shipped) and gone at 2.7% (full ink). The check draws the tunnel at full ink as well and must see it fall under the line, so the fault is in the run. On software WebGPU the seven read 6.7% (Zoom Tunnel), 8.7% (Song Groove, its front plate alone), then 11.4 to 20.4%; the tunnel shipped at full ink instead turns the line red at 2.7%.

**Why Star, Waves and Groove passed three times the light at Lamp Ground 0**: not the sheets. Those were the three looks with a second plate (Star and Waves through the house look they start from, which has had one plate since; the other four had one plate then and now). On the lamp both plates and the sheets are filters in one beam, so order does not matter. On the black ground a plate's dye is painted as its own light, and the second plate's is painted over the front plate and the sheets, so it covers their lines. Song Groove today, sheets' pass on black and on the lamp: 0.68 and 0.23 with both plates, 0.25 and 0.23 with the front one alone. It is meant, so it is a sentence in the guide (Moiré Sheets) and a line in the check, not a fix.

## Found
- **45a-15b** (XS, S): `scripts/moire.mjs` also takes its looks from `lab.lookIds()` (line 99), which leaves out a look on hold, so since 2026-12-24 its line about every look with sheets no longer draws Zoom Tunnel. Small: read the pack's list there as `lampink` does, or do it when the look comes back.

## Notes
- **45a-15**: the check line and the guide's sentence are in; what is left is the owner's bar, from 3% to 6.7%, which only Zoom Tunnel is in. That look is on hold with Lava Lamp since 2026-12-24, so nothing waits on the bar until it returns. The check reads the pack's own list for that reason: a list read off the shelf (`lab.lookIds()`) leaves a held look out without a word.
