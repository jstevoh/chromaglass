# 9ag: check and brief owed for front-lit ferrofluid looks and dye contracts
Need: check
Item: 9ag
Waits: a repo check (and Claude brief) defining Ferro Paint and Magnet Garden's target luminance, colourfulness, hue range, and front-lit dish reflection without external reference files, plus Mac GPU lab availability for `spikes`/`domes`/`lampjudge`
Added: 2026-12-21

`9ag` asks for Ferro Paint and Magnet Garden to look lit from the front in the reference photos' colours (Ferro Paint luminance `0.56`, colourfulness `129`, blue-to-orange with bright dye between glossy black channels; Magnet Garden black on near-white `0.74`) and names `npm run watch -- <take> --vs <ref>`.

Why it waits:
1. `reelreader.config.json` points references to `$CHROMAGLASS_REFERENCES`, `/mnt/project-files/references`, and `~/chromaglass-films/references` — none are inside the repo, so automated runs cannot run `--vs <ref>`.
2. No existing check in `scripts/checks.json` measures Ferro Paint's luminance/colourfulness/hue spread or Magnet Garden's ground brightness (`bondmaze` checks maze period only, `ferropour` checks coverage/scatter only, `ferrodye` checks `phaseDisplace` only, `ferrolook` hardcodes `ledColor: '#1a1408'`).
3. `src/gpu/wgsl/plate/phaseChem.ts` already draws the corner key glint, Fresnel room reflection, 9-ray star, and `ringTop` macro ring light. Deciding whether `9ag` changes only the presets (`lampGround`, `ledColor`, `PRESET_CONTRACTS` in `src/presets.ts` / `src/presetPlate.ts`) or adds a new overhead dish reflection in `phaseChem.ts` (and verifying `spikes`/`domes`/`lampjudge` on Metal) needs a brief and a check on `main`.
4. Related open item: `28i-7i` (`docs/plan/28-preset-palettes-2.md`) tracks Ferro Paint photographing dim since `28i-7` switched it to warm neighbours `[0, 17, 21, 2, 20]`.
