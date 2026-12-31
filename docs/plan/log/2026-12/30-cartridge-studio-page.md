# 34a-9: standalone Cartridge Studio browser sandbox page

Ships: 34a-9

Adds the dedicated, zero-install ChromaGlass Cartridge Studio & Developer Platform page at `public/cartridges.html` (backed by `public/cartridges/schema.mjs`, `public/cartridges/starters.mjs`, and `public/cartridges/studio.js`) and links it beside `/pro.html` on `src/components/Landing.tsx`. Following `public/pro.html`'s static architecture keeps `src/main.tsx`, `src/App.tsx`, and `npm run startup` completely untouched while giving shader artists, creative coders, and AI vibe-coders a live 60 fps WebGL2/Canvas2D sandbox (with `uPrevFrame` ping-pong feedback, `256×2` `uAudioTex` FFT + waveform, `uBpm`/`uBeatPhase`/`uBarPhase`/`uOnset`/`uEnergy` timing uniforms, Shadertoy `mainImage()` auto-shim, and drag-and-drop MP3/WAV/FLAC audio testing), v2.1 schema + `capabilities.gpuTier` validator, simulated Lamp CG-L1 satin-brass deck, `.cgcart.json` export/import, LAN Lamp push, AI vibe-coding prompt, and Basic/Home/Pro + Creator Pass documentation.

## Found
- **34a-9** (M, open): standalone Cartridge Studio page (`public/cartridges.html`) with live WebGL2/Canvas2D sandbox, v2.1 manifest + `capabilities` validator, ping-pong feedback & FFT audio texture, MP3/WAV test player, Lamp CG-L1 hardware simulator, and Basic/Home/Pro + Creator Pass documentation.

## Notes
- **34a-9**: Served directly at `/cartridges.html` with zero changes to `firebase.json` (so security headers and full-matrix CI stay clean); a future hosting PR can optionally add a `/cartridges` → `/cartridges.html` rewrite alongside `/pro` and `/press`.
