Ships: 12-tv

Added a lazy-loaded `?lamp` headless WebGPU stage (`src/components/LampStage.tsx`, routed from `src/main.tsx`) so the ChromaGlass Lamp (CG-L1) prototype and appliance can embed the live WebGPU fluid solver directly (leading with `splodascope`) and drive presets, PULSE gain, DRIFT speed, lamp dimmer, visual hold, and live 20–60 Hz audio meters via same-origin `postMessage`.

## Found

- **12-tv** The Lamp `/tv` stage already mounted `chromaglass/dist` and emitted `cg-lamp-state` / `cg-lamp-meter` messages, but ChromaGlass had no headless `?lamp` listener to receive them without loading the desktop desk chrome or sign-in gate.

## Notes

- **12-tv** Lazy-loaded in its own chunk so regular web, phone, cast, and TV bundles pay zero bytes. Verified `npm run lint`, `npm run sizes`, `npm run build`, and `npm run planlog`.
