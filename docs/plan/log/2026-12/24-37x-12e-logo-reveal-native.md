# 37x-12e: Reveal logo in the native app, and Logo keep from a set list file

Ships: 37x-12e

Reveal logo did nothing in the Mac app (and nothing with the engine in its worker), for three
reasons one behind the other. Each is fixed where it was, with its own check, and the whole path
is then asked of the Mac's helper itself.

**The press.** A press was a note in the page's own module (`askLogoReveal`, taken by the frame
with `takeLogoReveal`), which an engine in another thread or another process never reads. It is
now a command: `lib/logoReveal.ts` gains a carrier (`carryLogoReveal`), which the page's plate
proxy (`components/plateWorker.ts`) registers while its thread is open, so every press goes over
as the command `logoReveal` and `workerHost.runCommand` asks the reveal in the engine's own
realm. `askLogoReveal` stays the one door: the Stage desk's button, the phone's Title card, the
remote, a song show's step and a moment all call it as before, so none of the five changed, and
the phone's press works through the same door (`npm run phone` unchanged). `App.tsx` had 13
bytes of room under its ceiling, which is the other reason the press was not threaded through it.

**The logo.** The mark was a bitmap, and no bitmap crosses the Mac's pipe. To a thread that takes
none the page now sends it once, when it is loaded, as its pixels: read at no more than 256 by
256 (never enlarged), base64 on one JSON line, at most about 350 KB. The engine keeps them as
the mark's `pixels` with no picture to draw. `npm run enginewire` 138 → 145 lines, all pass.

**The split.** The helper is Node and has no 2D canvas, so `logoRevealInks` made no inks.
`lib/logoMelt.ts` gains `logoRaster`, which samples the logo from its pixels where there is no
canvas; the melt's mask and the reveal's inks both read it. Against the canvas's own split of
the same logo (`npm run logoreveal`, 19 → 21 lines): the same count of inks at three angles,
shares within 0.0165, colours within 0.0027, box within 0 cells, cover within 3.8%; the same
pixels mirrored differ 124%.

**The whole path** (`npm run enginehelper -- --reveal-only`, also in the full run): a made logo,
red over white, sent to the helper as its pixels, then the press. Where the logo lies the frame
is 49.37 levels from the bare run's and 0.41 at the frame's top and bottom rows; the red half
leaves 0.13 levels of green and blue and the white half 12.36, and the same logo sent upside
down gives 12.00 above and 0.12 below. The press with no logo, and the logo with no press, pour
nothing (0.00 and 0.00). Read on software Vulkan; the Mac's own reading is in
`docs/plan/needs/37x-12e-mbp.md`.

**Logo keep from a set list file.** Logo keep is a rig key, so no look and no set item can carry
it. A set list file may now say it once at its top, `"show": { "logoRevealKeep": true }`
(`SetListShow`): the Set panel's import and the assistant's import set the room's switch and say
so in the summary (`npm run setlist` 26 of 26).

## Found

- **37x-12e-b** (S, bug): Fire Rings' press has the same gap as Reveal logo had: `askRingsFire`
  is page module state taken in `src/engine/frame/stepRings.ts`, so it never reaches a worker or
  the Mac's helper. The carrier in `lib/logoReveal.ts` is the pattern.
- **37x-12e-c** (S, gap): the logo as a watermark, a poured still and the poured words' logo
  still do not reach the helper: a mark held as pixels has nothing to draw. The watermark could
  be uploaded from the same pixels with `writeTexture`. Poured words probably cannot be drawn
  there at all (no canvas for the type); not read.
- **37x-12e-d** (S, gap): the app's own set list export writes no `show` block, so a file that
  came in with Logo keep on goes out without it. Either the export writes what the room has, or
  the guide's note stands.
- **37x-12e-e** (S, gap): the assistant's Undo of an imported set list puts the set back and
  leaves the room's Logo keep where the import set it.
- **37x-12e-f** (S, check): the Set panel's hand-over of the show block to the room is proven by
  a source-text line in `scripts/setlist.mjs`, not by a press in a browser.
- **37x-12e-g** (S, check): a cloud session that starts fresh has no Vulkan driver, and the helper sessions fail with
  "no-adapter" until `apt-get update && apt-get install mesa-vulkan-drivers` is run. The
  session-start hook could do it, or the check could say so in one line instead of six NaN lines.
- **37x-12e-h** (S, gap): `src/lib/README.md` is 102,100 bytes with this PR (870 of them this
  PR's), 300 under the 102,400 limit, and its **Fluid physics.** and **Show.** paragraphs are single
  lines of 13 to 17 KB that five merges to main conflicted with in one night (this PR brought main
  in five times for it; at the fifth, its sentences were cut down and moved out of those lines into
  the short list above them, or the merge would have read 102,620 bytes and failed `npm run sizes`).
  The next PR that adds a few sentences fails `npm run sizes`. Split the README by subject (a pure
  move in its own PR), with the long paragraphs broken into one line per module so two PRs can add
  to them without a conflict.

`npm run assistant` is red on main before this change: "the relay's room keys are the page's
RIG_KEYS and SETUP_KEYS (91 against 92)". Not this PR's; the main reds lane has it.

## Notes

- **37x-12e** the line of about 350 KB through the Swift app's pipe to the helper has never been
  read on a Mac. The helper's side is Node's readline, which has no line limit; the cloud's check
  writes straight to the helper's stdin.
- **37x-12c** (the Mac's film of the reveal with the [client's] logo) can now be taken in the native
  app once the reading above is in.
