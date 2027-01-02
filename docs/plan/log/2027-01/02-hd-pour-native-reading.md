# The HD pour in the native Mac app: which path a reveal and a still take, read in the cloud

Ships: 37x-12e-m

The handover asked for Logo Reveal and the HD pour (`WebGPUPourMapPass`, PR 2716) to be checked inside native 1.3.4038, and first for an answer to an open question: the pass is WebGPU code and a show plays the Metal plate, so does it run there at all, or does the Mac app fall back to the CPU pour? This entry is the answer and everything that could be read without the Mac. The reading in the installed app on Metal is still owed (`docs/plan/needs/37x-12e-mbp.md`, rewritten here for 1.3.4038, the wall with it).

**It runs there.** The Mac app's plate is not a second renderer: the helper runs the same engine (`src/engine/`) on Dawn, and Dawn draws on Metal. The frame's draw (`src/engine/frame/draw.ts`) asks `pourMapActive()` and hands the post chain the pass exactly as the page's worker does. A Logo Reveal crosses as the command `logoReveal`; `step.ts` then lays the dye pad and the logo's inks on the solver grid (`queueLogoReveal`) and seeds the pass with the mark's pixels (`seedPourLogo`), held still while the pad holds, carried by the flow after, faded into the dye by 26 s. A poured still does both too (`acts.ts`): `fluid.injectImage` is the CPU pour (`pourPictureCpu`, one pixel to a cell, 37x-12l) and `seedPourImage` the pass over it, 42 s. So neither is a fallback: the dye is poured as before and the sharp picture is drawn over it from its own pixels.

**What was measured (software Vulkan, the helper as the app starts it, a 512 px plate, a 256 grid).**

| reading | result |
|---|---|
| `npm run enginehelper -- --reveal-only` on main | all ok; the reveal reads 85.32 levels from the bare plate where the logo lies (bar 20) |
| a 1024 by 1024 picture as one `picture` line (4,194,304 bytes, 5,592,408 characters of base64) | crosses the helper's stdin and the engine whole, as a mark and as a still: all four corner blocks arrive, upright; 0 faults |
| 8 px stripes in that picture, Logo Reveal, 8 frames after the press | 120.2 levels of stripe with the pass; 0.7 with `pourMapActive()` made false in a copy of the engine |
| the same stripes, poured still | 113.2 levels with the pass; 2.9 without |
| the released `ChromaGlass-Native-1.3.4038.zip` | its `dawnplate/plate.mjs` holds the pass (27 mentions of `pourMap`, the advect shader, `logo-stencil`); stamped 58ea5c29 |
| the same zip for the client's file | 419 files: none by name, none by text, none by bytes (the removed PNG's hash, a raw 64-byte piece and an 80-character base64 piece of it: 0 hits) |

The 8 px stripes are finer than the grid's cells at that size, which is why the dye alone cannot carry them; the pass is the whole of the sharpness. The test picture was made (stripes, checks, a block in each corner), never the client's art. The run is a scratch script, not a check: it builds the engine twice with esbuild (as is, and with the pass switched off), sends the picture to `scripts/dawnplate-host.mjs` and reads the helper's own grab.

Not proven by any of this: Metal itself, the Swift leg of the bridge (the page's line goes through `DawnPlatePlumbing.sendLine`, which has no size limit in the code but has never carried 5.6 MB), the mark kept after a restart, `logo-stencil` on the plate, the wall.

The two doc lines that still gave the old sizes are corrected (`src/engine/README.md`, `docs/guide.md`: 512 by 512 and 256 by 256 became 1024 by 1024 of area with PR 2716, which changed the export and not the README). `npm run readmes` 0 out of step.

## Found

- **37x-12e-k** (M, open): the HD pour pass in the Mac helper is held by no check. Nothing under `scripts/` names the pass; `enginehelper -- --reveal-only` would pass with it removed (its logo is 128 by 64 and its bar is the dye). The line to write: a 1024 by 1024 picture with stripes finer than a cell through the helper, stripe contrast over a bar with the pass and under it in a copy without (120 against 0.7 here), and the four corners for "whole". It belongs with the checks owed for PR 2716.
- **37x-12e-l** (M, open): the sharp picture and the dye under it are laid in two different boxes. A square still: dye 0.83 by 0.51 of the plate, picture 0.73 by 0.73. A square logo: pad 0.76, logo 0.71. `pourPictureCpu` stretches every picture to one fixed box; the pass keeps the picture's shape; they agree only at 1.63 to 1 (a logo: wider than 1.04 to 1). When the pass fades, what is left is the stretched pour. Need filed: `docs/plan/needs/37x-12e-l-pour-boxes.md`.
- **37x-12e-m** (S, shipped here): `src/engine/README.md` and `docs/guide.md` gave `MARK_PIXELS` and `POUR_PIXELS` as 512 by 512 and 256 by 256 after PR 2716 raised both to 1024 by 1024.
- **37x-12e-n** (S, open): the pass, its two pipelines and its 512 by 512 float textures are made at the first press (`this.pourMapPass ??=` in `src/gpu/post.ts`), and the picture's texture is written then. On software Vulkan a session with the pass took 20 s against 11 s without, which says nothing of Metal; whether the press drops frames on the show Mac is part of the Mac reading. If it does, make the pass when a mark is loaded, not when it is first poured.
- **37x-12e-o** (S, open): a mark's line is now up to 5.6 MB and `DawnPlatePlumbing.write` writes it in one call under its lock, through a pipe that holds 64 KB at a time, so the caller waits for the helper to read all of it. Read on the Mac whether the page or a finger stalls for it; if so, write picture lines from a queue of their own.

## Notes

- **37x-12e**: the Mac reading owed is rewritten for the installed 1.3.4038 and the 1024 by 1024 line, with the wall's half to be taken with the other projector readings.
- **37x-12g**: the released 1.3.4038 bundle reads clean of the client's file by name, text and bytes; the one-line `find` on the installed copy is in the Mac reading.
- **37x-12i**: the client's name is out of `docs/plan/needs/37x-12e-mbp.md`.
