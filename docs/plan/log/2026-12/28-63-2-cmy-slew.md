# 63-2 follow-up: subtractive CMY slots, DMX chroma boost, and fluid mover slew

Ships: none

## Notes
- **63-2** (2026-12-28): Live Capture 2026 Student Edition visual verification against the 17-channel Robe ColorWash 1200E AT movers (`Student Edition Club.c2s`) plus the live 25' NDI® Out ChromaGlass backdrop revealed three real-world lighting gaps: (1) club moving washes use subtractive CMY mixing rather than additive RGB (feeding RGB into CMY inverted blue plates into muddy orange), (2) raw dye averages sit around 40–60% saturation and looked washed-out beside the 500-nit screen, and (3) unsmoothed sine/formation shifts felt aggressive on 530° movers. Added peak-normalised `c`, `m`, `y` slots (`255 - channel/peak*255`, preserving hue saturation while `d` handles dimming), DMX chroma boost (`saturateRgb`, disabled for legacy `rigFromArtnetConfig` so `buildUniverse` byte parity is unchanged), four beat-locked symmetrical mover formations with gentle bass/beat dimmer breathing and zoom punch, and per-fixture exponential pan/tilt slew smoothing (`moverPos`, default `ENGINE_DEFAULT_ENERGY = 0.5`).
