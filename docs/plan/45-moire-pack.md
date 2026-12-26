# 45. The moiré pack: printed sheets on the stage, sold as an art pack

**Asked 2026-11-03** by the owner, from a liquid light shop's post of its moiré transparency
sets (two printed line sheets stacked on the overhead, the top one turned by hand): "let's
create an add-on pack for sale of this". The owner chose on 2026-11-07: a Home add-on,
included in Pro (Pro has every art pack, PLAN 23), with a minute's try for everyone else;
and "a couple different designs that the other dude isn't selling, so it doesn't seem like a
rip-off". So six sheets are the shapes every moiré set prints, drawn in our own way, and four
are sheets film cannot be printed as.

The physics, which the shader keeps (`src/gpu/wgsl/plateMoire.ts`): light through two
printed sheets is the product of their transmissions, and two gratings of nearly the same
pitch multiply into their difference, the slow fringe. Ink passes 2%, the film 92%. A sheet
off the plane the lens focuses on (the liquid) is seen through a disc of confusion of its
distance times the lens's half-angle (0.12). The lower sheet lies under the glass and is seen
through the liquid, bent by (1 - 1/n) of the surface's slope, so a moiré magnifies the edge of
every pool and drop into its fringes, the way a moiré deflectometer measures a surface. Each pixel is
the exact box integral of the printed square wave, so the screen's grid adds no moiré of its
own. Check: `npm run moire`.

- **45a. The sheets on the plate, the desk, the phone and six looks** (**shipped**, this
  PR). Ten designs (`lib/moire.ts` `MOIRE_SHEETS`): Lines, Rings, Spokes, Spiral, Dot
  Screen, Waves, and ours, Quasicrystal (five-fold, never repeats), Colour Inks (cyan,
  magenta and yellow at the printer's screen angles), Song Groove (a record's groove, its
  wiggle patched to the bass) and Zoom Grid (log-polar: the beat spirals inward for ever).
  Settings `moireAmount` (0 by default, so every look is as it was), the two sheets, Turn,
  Spin (on the stage's clock, `lib/stageClocks.ts`), Slide, Scale, Lines, Gap (mm), Curl and
  Flip (the upper sheet face down, which is what crosses two spoke sheets into diamonds). The
  desk's **Moiré Sheets** section, the phone's Looks sheet (`phone/PhoneMoire.tsx`), MIDI
  for the ink, Turn and Spin. Six looks (seven since 45a-11) in the look menu's **Moiré pack** group
  (`presetsMoire.ts`). Gate: `canUseMoirePack` in tierGates, open where tiers are not
  enforced, Pro where they are; a look of the pack opens the account sheet when locked.
  A pack look is its house look's plate under its own id (`plateLook`, presetPlate.ts:
  dyes, pours, dish, areas and seed), and a sheet's cord takes the last of the house look's
  cords, so every look keeps 28i-3b's two or three; Quasicrystal Garden and Zoom Tunnel print
  their sheets at 0.6 ink, since at full ink their dense patterns left under a fifth of the
  frame for the dye (`npm run litstage` c4) and the lamp under 6% of the picture
  (`npm run lampzero`; since 2026-11-12 that line reads a sheeted look through its sheets and
  no longer holds the ink, 45a-15 below). `npm run grainedge` asks the grain under the sheets,
  as it asks it under Roy's print.
  Found while building it, not done:
  - **45a-9. A pack bought before Home is held, not refunded.** The Worker holds a pack order
    with no Home key on file (`holdOrder`, reason `pack with no Home key`) for the owner to
    refund by hand. If buyers do this, file the pack against the email and apply it when the
    Home key is filed, rather than asking the owner to refund.
  - **45a-10. Song Groove shows no fringes in a still.** Photographed for the website on the
    Mac's GPU 18 s after it opened (`?look=moire-groove`, the other five drawing their
    fringes in the same run), the frame was Cell Bloom's dye and grain with no sheet lines
    anywhere. Either the groove's lines are finer than a pixel at 256² and the gap's blur
    takes them, or the lamp is not under them; find which, and make the look read.
  - **45a-3. A hand on the sheet.** The real thing is played by turning the top sheet with a
    hand. A Turn Sheet tool (drag round the centre sets the turn, a flick spins it), on the
    desk, the phone's pad and the remote, as the Spin tool is built (`SpinHand`); the
    visualizer has no room until its tool handling moves to a module (19ai-10).
  - **45a-4. Defocus, two shortcuts.** Each sheet is blurred by the lens's disc taken as a
    tent of the same variance, which keeps the loss of contrast and not the jinc's reversal
    of a pitch finer than its first zero; and the two blurred sheets are then multiplied,
    where the lens averages their product over its cone. For sheets either side of the
    liquid a ray crosses them displaced opposite ways, so the fringe blurs as a grating of
    kA + kB: at the default 3 mm and 48 lines, to 0.91 of its contrast where the shader
    draws 0.95, and further apart at a deep gap. Do the cone's average per harmonic pair if
    the owner sees the difference on the wall.
  - **45a-5. The closeup through the sheets.** The macro closeup is a camera on the plate and
    draws no sheets; a closeup of a moiré look shows the liquid alone. Draw the sheets in
    plate coordinates at the closeup's zoom.
  - **45a-12. The Waves clip on the website.** The owner liked it in motion, so the
    landing page's moiré card (45a-8, PR #691) should play it as a short loop beside the
    stills: a few seconds off the Mac's take (the film script and takes are on the owner's
    Mac), as a muted, looping, `playsinline` video under 1 MB with a still as its poster.
    Needs #691 merged and a Mac session for the file.
    - 2026-12-22, #1964: (2026-12-22, no code changed): blocked on the missing Waves clip and poster from the owner's Mac take (PR #691 and PR #731 are merged, and `public/landing/moire/` holds only the four 960×600 stills `moire-star.webp`, `moire-ripple.webp`, `moire-press.webp`, `moire-tunnel.webp`; `public/looks/moire-waves.webp` is a 240×150 thumbnail, and no moiré reel take or film script exists in the repo, while this run may neither look outside its workspace nor film under the 2026-11-26 rule) and no check exists yet for a Waves `<video>` loop on the moiré card (`scripts/signin.mjs:658-665` checks only the 4 `<img>` stills at `>= 960` px and the Buy link; `scripts/landinghero.mjs` covers only hero, looks grid, and music clip). Providing the cut muted/looping/`playsinline` clip (< 1 MB) plus its 960×600 poster from the Mac take and a check for it clears this item.
    - 2026-12-22, #2006: (2026-12-22, no code changed): blocked on the missing Waves clip and poster from the owner's Mac take (PR #691 and PR #731 are merged, and `public/landing/moire/` holds only the four 960×600 stills `moire-star.webp`, `moire-ripple.webp`, `moire-press.webp`, `moire-tunnel.webp`; `public/looks/moire-waves.webp` is a 240×150 thumbnail, and no moiré reel take or film script exists in the repo, while this run may neither look outside its workspace nor film under the 2026-11-26 rule) and no check exists yet for a Waves `<video>` loop on the moiré card (`scripts/signin.mjs:658-665` checks only the 4 `<img>` stills at `>= 960` px and the Buy link; `scripts/landinghero.mjs` covers only hero, looks grid, and music clip). Providing the cut muted/looping/`playsinline` clip (< 1 MB) plus its 960×600 poster from the Mac take and a check for it clears this item.
    - 2026-12-22, #2097: (2026-12-22, no code changed): blocked on the missing Waves clip and poster from the owner's Mac take (PR #691 and PR #731 are merged, and `public/landing/moire/` holds only the four 960×600 stills `moire-star.webp`, `moire-ripple.webp`, `moire-press.webp`, `moire-tunnel.webp`; `public/looks/moire-waves.webp` is a 240×150 thumbnail, and no moiré reel take or film script exists in the repo, while this run may neither look outside its workspace nor film under the 2026-11-26 rule) and no check exists yet for a Waves `<video>` loop on the moiré card (`scripts/signin.mjs:658-665` checks only the 4 `<img>` stills at `>= 960` px and the Buy link; `scripts/landinghero.mjs` covers only hero, looks grid, and music clip). Providing the cut muted/looping/`playsinline` clip (< 1 MB) plus its 960×600 poster from the Mac take and a check for it clears this item.
    - 2026-12-22, #2272: (2026-12-22, no code changed): blocked on the missing Waves clip and poster from the owner's Mac take (PR #691 and PR #731 are merged, and `public/landing/moire/` holds only the four 960×600 stills `moire-star.webp`, `moire-ripple.webp`, `moire-press.webp`, `moire-tunnel.webp`; `public/looks/moire-waves.webp` is a 240×150 thumbnail, and no moiré reel take or film script exists in the repo, while this run may neither look outside its workspace nor film under the 2026-11-26 rule) and no check exists yet for a Waves `<video>` loop on the moiré card (`scripts/signin.mjs:658-665` checks only the 4 `<img>` stills at `>= 960` px and the Buy link; `scripts/landinghero.mjs` covers only hero, looks grid, and music clip). Providing the cut muted/looping/`playsinline` clip (< 1 MB) plus its 960×600 poster from the Mac take and a check for it clears this item.
  - **45a-15. How much ink before the lamp is lost under a sheet** (found 2026-11-12, 27f-9h).
    A pack look is its house look under sheets, so Zoom Tunnel took the Lava Lamp's gold LED,
    its brighter exposure and its no-hands settings when the Lava Lamp changed, and
    `npm run lampzero` went red on it: "moire-tunnel 6%". The lamp's ground had not stopped
    reaching it. The line reads how far a look differs from itself at Lamp Ground 0 against a
    6% bar placed for looks with no sheets, and the tunnel's two sheets pass 39% of the light,
    so it had read the Lava Lamp's number times 0.39 since the pack shipped: 6.54% on main
    (the Lava Lamp 17.03%), 5.56% with the gold LED (the Lava Lamp 14.12%). lampzero now
    divides a sheeted look's difference by what its sheets pass (the larger of the share at 0
    and as shipped: Star, Waves and Groove pass 0.64 to 0.68 at 0 and 0.22 to 0.26 on the
    lamp, the other four the same both ways) and prints it beside the same look with its
    sheets lifted; all seven agree within three points. **What that gave up:** the line no
    longer holds a sheet's ink to the lamp's share of the picture, which is half of why the
    Garden and the tunnel print at 0.6 (above). At full ink the tunnel passes it now with the
    lamp at 2.26% of the picture. `npm run litstage` c4 still holds the ink by the dye left in
    the frame. Wanted: a line of its own for "the lamp can be seen under the ink", with a bar
    someone looked at (a picture judged, as lampjudge's 6% was), not one read off a look that
    happened to pass. Also open: why the spoke, wave and song sheets pass three times the
    light at Lamp Ground 0 that they pass on the lamp, when the ring, quasi, ink and zoom
    sheets pass the same both ways; if that is the sheets being drawn another way on the
    black ground, it wants a sentence in the guide, and if it is not meant, a fix.
    - 2026-12-22, #1937: Checked on `origin/main` (`9d19e4d03`) and PR history (#820 opened the item and added the sheet division to `scripts/lampzero.mjs`; #676, #691, #731 shipped the pack and looks; no open PR touches `45a-15`).   - `src/gpu/wgsl/plateMoire.ts` does not read `U.lampGround`; `moireSheets` depends only on `uv`, `normal0`, `U.moire*`, `U.macroOn`, `U.resolution`, and `U.rotation0`.   - Pure-JS evaluation of `moireSheets` at `S = 192` (matching `scripts/lampzero.mjs`) gives mean transmissions in `0.213–0.377` for all seven shipped moiré looks: `moire-star` `0.219` (`0.220` in `POOLS`, `0.219` outside), `moire-waves` `0.252` (`0.298` / `0.232`), `moire-ripple` `0.237` (`0.219` / `0.245`), `moire-garden` `0.334` (`0.341` / `0.332`), `moire-press` `0.230` (`0.201` / `0.242`), `moire-groove` `0.213` (`0.227` / `0.208`), `moire-tunnel` `0.377` (`0.371` / `0.380`).   - A `Math.fround` (`f32`) sweep of `moireBox(u, d, 0.5)` for `d` in `[0.001, 0.99]` found no `d` whose mean over `u` in `[0, 1]` differed from `0.5` by more than `0.02`.   - At `moireAmount = 1`, `c = 0.5`, `MOIRE_INK = 0.02`, and `MOIRE_FILM = 0.92`, even perfectly aligned sheets pass at most `(0.5 * 1 + 0.5 * 0.02 * 0.02) * 0.92 * 0.92 = 0.423` on average. So the `0.64–0.68` ratio at `lampGround = 0` on Star, Waves and Groove cannot come from `plateMoire.ts` drawing those sheet designs differently on black; confirming what does produce it requires running the real shader when `owner-mac` is free (or in cloud CI).   - Tracked in `docs/plan/needs/45a-15-ink-lamp-bar.md` (`Need: owner`) and `docs/plan/needs/45a-15-ink-lamp-check.md` (`Need: check`). No `docs/guide.md` sentence or shader change was written because the shader-side cause is not yet verified.
    - 2026-12-22, #2006: Checked on `origin/main` (`9d19e4d03`) and PR history (#820 opened the item and added the sheet division to `scripts/lampzero.mjs`; #676, #691, #731 shipped the pack and looks; no open PR touches `45a-15`).   - `src/gpu/wgsl/plateMoire.ts` does not read `U.lampGround`; `moireSheets` depends only on `uv`, `normal0`, `U.moire*`, `U.macroOn`, `U.resolution`, and `U.rotation0`.   - Pure-JS evaluation of `moireSheets` at `S = 192` (matching `scripts/lampzero.mjs`) gives mean transmissions in `0.213–0.377` for all seven shipped moiré looks: `moire-star` `0.219` (`0.220` in `POOLS`, `0.219` outside), `moire-waves` `0.252` (`0.298` / `0.232`), `moire-ripple` `0.237` (`0.219` / `0.245`), `moire-garden` `0.334` (`0.341` / `0.332`), `moire-press` `0.230` (`0.201` / `0.242`), `moire-groove` `0.213` (`0.227` / `0.208`), `moire-tunnel` `0.377` (`0.371` / `0.380`).   - A `Math.fround` (`f32`) sweep of `moireBox(u, d, 0.5)` for `d` in `[0.001, 0.99]` found no `d` whose mean over `u` in `[0, 1]` differed from `0.5` by more than `0.02`.   - At `moireAmount = 1`, `c = 0.5`, `MOIRE_INK = 0.02`, and `MOIRE_FILM = 0.92`, even perfectly aligned sheets pass at most `(0.5 * 1 + 0.5 * 0.02 * 0.02) * 0.92 * 0.92 = 0.423` on average. So the `0.64–0.68` ratio at `lampGround = 0` on Star, Waves and Groove cannot come from `plateMoire.ts` drawing those sheet designs differently on black; confirming what does produce it requires running the real shader when `owner-mac` is free (or in cloud CI).   - Tracked in `docs/plan/needs/45a-15-ink-lamp-bar.md` (`Need: owner`) and `docs/plan/needs/45a-15-ink-lamp-check.md` (`Need: check`). No `docs/guide.md` sentence or shader change was written because the shader-side cause is not yet verified.
    - 2026-12-22, #2097: Checked on `origin/main` (`9d19e4d03`) and PR history (#820 opened the item and added the sheet division to `scripts/lampzero.mjs`; #676, #691, #731 shipped the pack and looks; no open PR touches `45a-15`).   - `src/gpu/wgsl/plateMoire.ts` does not read `U.lampGround`; `moireSheets` depends only on `uv`, `normal0`, `U.moire*`, `U.macroOn`, `U.resolution`, and `U.rotation0`.   - Pure-JS evaluation of `moireSheets` at `S = 192` (matching `scripts/lampzero.mjs`) gives mean transmissions in `0.213–0.377` for all seven shipped moiré looks: `moire-star` `0.219` (`0.220` in `POOLS`, `0.219` outside), `moire-waves` `0.252` (`0.298` / `0.232`), `moire-ripple` `0.237` (`0.219` / `0.245`), `moire-garden` `0.334` (`0.341` / `0.332`), `moire-press` `0.230` (`0.201` / `0.242`), `moire-groove` `0.213` (`0.227` / `0.208`), `moire-tunnel` `0.377` (`0.371` / `0.380`).   - A `Math.fround` (`f32`) sweep of `moireBox(u, d, 0.5)` for `d` in `[0.001, 0.99]` found no `d` whose mean over `u` in `[0, 1]` differed from `0.5` by more than `0.02`.   - At `moireAmount = 1`, `c = 0.5`, `MOIRE_INK = 0.02`, and `MOIRE_FILM = 0.92`, even perfectly aligned sheets pass at most `(0.5 * 1 + 0.5 * 0.02 * 0.02) * 0.92 * 0.92 = 0.423` on average. So the `0.64–0.68` ratio at `lampGround = 0` on Star, Waves and Groove cannot come from `plateMoire.ts` drawing those sheet designs differently on black; confirming what does produce it requires running the real shader when `owner-mac` is free (or in cloud CI).   - Tracked in `docs/plan/needs/45a-15-ink-lamp-bar.md` (`Need: owner`) and `docs/plan/needs/45a-15-ink-lamp-check.md` (`Need: check`). No `docs/guide.md` sentence or shader change was written because the shader-side cause is not yet verified.
    - 2026-12-22, #2272: Checked on `origin/main` (`9d19e4d03`) and PR history (#820 opened the item and added the sheet division to `scripts/lampzero.mjs`; #676, #691, #731 shipped the pack and looks; no open PR touches `45a-15`).   - `src/gpu/wgsl/plateMoire.ts` does not read `U.lampGround`; `moireSheets` depends only on `uv`, `normal0`, `U.moire*`, `U.macroOn`, `U.resolution`, and `U.rotation0`.   - Pure-JS evaluation of `moireSheets` at `S = 192` (matching `scripts/lampzero.mjs`) gives mean transmissions in `0.213–0.377` for all seven shipped moiré looks: `moire-star` `0.219` (`0.220` in `POOLS`, `0.219` outside), `moire-waves` `0.252` (`0.298` / `0.232`), `moire-ripple` `0.237` (`0.219` / `0.245`), `moire-garden` `0.334` (`0.341` / `0.332`), `moire-press` `0.230` (`0.201` / `0.242`), `moire-groove` `0.213` (`0.227` / `0.208`), `moire-tunnel` `0.377` (`0.371` / `0.380`).   - A `Math.fround` (`f32`) sweep of `moireBox(u, d, 0.5)` for `d` in `[0.001, 0.99]` found no `d` whose mean over `u` in `[0, 1]` differed from `0.5` by more than `0.02`.   - At `moireAmount = 1`, `c = 0.5`, `MOIRE_INK = 0.02`, and `MOIRE_FILM = 0.92`, even perfectly aligned sheets pass at most `(0.5 * 1 + 0.5 * 0.02 * 0.02) * 0.92 * 0.92 = 0.423` on average. So the `0.64–0.68` ratio at `lampGround = 0` on Star, Waves and Groove cannot come from `plateMoire.ts` drawing those sheet designs differently on black; confirming what does produce it requires running the real shader when `owner-mac` is free (or in cloud CI).   - Tracked in `docs/plan/needs/45a-15-ink-lamp-bar.md` (`Need: owner`) and `docs/plan/needs/45a-15-ink-lamp-check.md` (`Need: check`). No `docs/guide.md` sentence or shader change was written because the shader-side cause is not yet verified.
    - 2026-12-25, #2272: the check line and the guide's sentence are in; what is left is the owner's bar, from 3% to 6.7%, which only Zoom Tunnel is in. That look is on hold with Lava Lamp since 2026-12-24, so nothing waits on the bar until it returns. The check reads the pack's own list for that reason: a list read off the shelf (`lab.lookIds()`) leaves a held look out without a word.
  - **45a-15b** (XS, S): `scripts/moire.mjs` also takes its looks from `lab.lookIds()` (line 99), which leaves out a look on hold, so since 2026-12-24 its line about every look with sheets no longer draws Zoom Tunnel. Small: read the pack's list there as `lampink` does, or do it when the look comes back.
