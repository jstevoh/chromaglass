# Sound section depth

Ships: none

Settings → Sound (`audio-input`) measured `3.54` screens deep (`2066 / 584`) at `900×860` on `/?debug&look=classic` (`main` `ff610969e`), above `qa`'s `3`-screen ceiling. None of Ableton Link, the ChromaGlass Bridge plugin (DAW), or OSC out renders without a show server, so folding only those three leaves `/?debug&look=classic` at `3.54`.

Added `src/components/settings/SoundFolds.tsx` (documented in `src/components/settings/README.md`) and updated `src/components/settings/SoundSection.tsx`:

- `OtherProgramsFold`: groups Ableton Link, the ChromaGlass Bridge plugin (`daw-bridge-row`), and OSC out (`OscOutRow`), rendered only when at least one is available (so `readable.mjs` never hits an empty `aria-expanded` button). Closed by default with a header summary (`All off`, `Link on`, `DAW on`, `DAW error`, `OSC on`, `OSC stopped`, joined with ` · `). Opens automatically when one is on or in trouble (`dawStatus.error` takes precedence over `DAW on`; licence locks do not force it open), or when Settings search matches it.
- `SetupFold`: groups `Input Delay` (and its note) and `On a New Song` (and its note), both set up once. Closed by default; opens automatically when Settings search matches them (`delay`, `input delay`, `song`, `new song`, `random`, etc.; `"input"` alone stays closed so mic picking does not open it).
- Both folds hide their body with `hidden` rather than unmounting, keeping every `data-testid` in the DOM. When `embed` is truthy (desk panel), both render their children directly with no fold button so desk panels show the same controls unchanged.
- Kept all live controls (`Sound Drive`, `Sound Impact`, `Sensitivity`, `Bass Boost`, `Beat Prediction`, `Beat Lead`, `Tempo`, `Tap`, `Listen`, `bpm`), `Auto Calibrate` + `room-readout` (for `renders.mjs`), `Song Detection` (for `switches.mjs`), and `What the sound moves` (`velocity`, `density`, `color`) in the open, in tighter rows: `Auto Calibrate` and `Recalibrate room` share a card above `room-readout`, `tempo-bpm` sits on the `Tempo` header row, and the three route selects sit inline beside their labels.

Measured at `900×860` on `/?debug&look=classic`: `audio-input` dropped from `3.54` (`2066 / 584`) to `2.73` (`1593 / 584`, `wide=0`, `secH=1517`), with all 37 other sections unchanged (`patches` `2.97`, `mixer` `2.58`, etc.). `npm run panel` `287/287`, `npm run panelkinds` `21/21`, `npm run desk` `67/67`, `layout.mjs` `115/115`, `readable.mjs` `all passed` (`450 views`, `365 closed parts walked`), `npm run lint` exit 0, `npm run sizes` `all passed`.

Found outside territory:
- `src/lib/settingsMap.ts:94`'s `terms` for `audio-input` omit `new`, `link`, `ableton`, `daw`, `bridge`, and `osc`, so `SettingsPanel` hides the entire `audio-input` section for queries such as `"new song"` or `"osc"` even though `SoundFolds.tsx` expands the fold inside it (`search "new song"` showed `secHidden: true, foldExpanded: "true"`). Queries already in `settingsMap.ts` (`"input delay"`, `"song"`) reveal both the section and the fold.
- `scripts/renders.mjs:702` reads `[data-testid="room-readout"]` and clicks `Recalibrate room` without opening a fold, and `scripts/switches.mjs:710` requires `song-detection-toggle` visible without opening a fold; both stayed in the open in a tighter layout instead of moving into `SetupFold`.
- The phone layout does not draw `SoundSection.tsx` directly (`PhoneSoundEar.tsx`, `PhoneDawBridge.tsx`, `PhoneStage.tsx`); when a phone opens More → Settings → Sound it uses `SettingsPanel`, where the same folds and `flex-wrap` rows apply.
- `daw-bridge-says` still carries `opacity-50` inside `OtherProgramsFold`, unchanged from `main` (not rendered when no show server is attached).

## Notes
- **13.5-osc**: `scripts/oscout.mjs:359` waits for `[data-testid="osc-out"]` to be visible immediately after opening Sound while OSC out is off (`24/25 checks passed`, failing `the app offers OSC out in Settings once its show server says it is there — no switch`). With "Other programs" closed by default, that check needs to click `[data-testid="other-programs-fold"]` first.
