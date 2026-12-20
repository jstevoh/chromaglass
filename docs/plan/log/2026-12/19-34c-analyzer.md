# 34c: Mixer analyzer row (spectrum, scope, spectrogram, goniometer)

Ships: 34c

Added the live audio analyzer row (`src/components/MixerAnalyzer.tsx`) to `src/components/MixerPanel.tsx`, shared across the Perform/Design Mixer sheet, the Desk Mixer panel, Settings → Live → Mixer, and the phone's Mixer sheet (`PhoneStage.tsx` passes `touch` and `testId="phone-mixer"`). Reads live `AudioData` from `ear.live.current` / `renderAudioRef.current` via `readLiveAudio()` in `src/app/earNow.ts` (set once in `src/app/useCastFeed.ts`) without touching `SoundPanel.tsx`, `useAudioAnalyzer.ts`, or growing `App.tsx`.

- **Desk & Settings (`!touch`)**: 2×2 grid drawing all four views simultaneously — **Spectrum** (the 8 log-spaced bands from `BAND_EDGES_HZ` using global dBFS `features.db` / `features.spectrum` relative to `features.floor` over `SPEC_DB_SPAN = 60` plus a log-frequency spectrum trace), **Scope** (rising zero-crossing triggered waveform from `timeDomainData`), **Spectrogram** (offscreen 160×96 scrolling log-frequency waterfall), and **Goniometer** (1:1 M/S phase vectorscope with L/R ±45° guides; mono `timeDomainData` draws along the vertical Mid axis).
- **Phone (`touch`)**: one view at a time selected by a 48 px-tall `Segmented` picker (`Spectrum`, `Scope`, `Spectrogram`, `Goniometer`).
- **Per-frame cost**: canvas rendering runs from refs inside an `IntersectionObserver`-gated `requestAnimationFrame` loop that skips redraws when `audio === lastAudio`, performing zero React re-renders and zero DOM mutations per frame.

Measured on `scratch/verify-34c-node.mjs` against real `AnalyserEmulator` + `AudioFeatures` + `SoundLevels` frames:
- 120 Hz mono tone: spectrum peak in `band2` (`levelsPeak=1`, `canvasPeak=1`), goniometer vertical line `lit=112, spanX=2, spanY=56`.
- 440 Hz mono tone: spectrum peak in `band4` (`levelsPeak=3`, `canvasPeak=3`), goniometer vertical line `lit=112, spanX=2, spanY=56`, scope `y=19..64`.
- 2500 Hz mono tone: spectrum peak in `band6` (`levelsPeak=5`, `canvasPeak=5`), goniometer vertical line `lit=112, spanX=2, spanY=56`.
- Silence: `0` spectrum bar pixels.

## Found
(none)

## Notes
- **34c**: The live ear (`useAudioAnalyzer.ts`, out of territory) produces mono `timeDomainData` from a single `AnalyserNode`, so `MixerAnalyzer` plots `L = R` along the Mid axis until optional `leftTimeDomainData`/`rightTimeDomainData` channels are provided on `AudioData`. Permanent browser check lines for the Mixer analyzer and phone `Segmented` picker are tracked in `docs/plan/needs/34c-analyzer-checks.md`.
