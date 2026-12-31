# 54x-5: OSCQuery 1.0 discovery and MIDI MPE input

Ships: none

Completed the remaining two protocol pieces of `54x-5` (after ArtSync & ANSI E1.31 sACN shipped in `63-5`, #2675):

- **OSCQuery 1.0 server discovery (`server/oscquery.js`, `server/bonjour.js`, `server/remote-server.js`, `desktop/electron-builder.config.cjs`, `server/README.md`)**: serves `GET /?HOST_INFO`, `GET /oscquery`, and `GET /oscquery/...` (with `?VALUE`, `?TYPE`, `?ACCESS`, `?RANGE`, `?DESCRIPTION` queries and CORS) describing ChromaGlass's `/chromaglass/setting/*`, `/action/*`, `/preset`, `/blow`, `/drop`, `/press`, `/wall/*`, `/tilt`, `/dye`, and `/out/*` namespace, and advertises `_oscjson._tcp.local` over Bonjour alongside `_chromaglass._tcp.local` so VDMX, vvvv, TouchDesigner, and Chataigne discover ChromaGlass automatically.
- **MIDI Polyphonic Expression (MPE) input (`src/lib/mpe.ts`, `src/lib/midi.ts`, `src/lib/noteVoices.ts`, `src/sim/noteVoicesStep.ts`, `src/hooks/useMidi.ts`)**: `parseMidi` decodes 14-bit Pitch Bend (`0xe0`, `PITCH_BEND = 129`), `MpeTracker` handles standard MPE Configuration Message RPN (`CC 101=0, CC 100=6, CC 6=N`) for Lower/Upper zones plus per-channel pitch bend, channel pressure, and CC 74 slide, and `voiceExpression` glides active liquid voices smoothly along Melody Walk's line with pitch bend, offsets `y` with CC 74 slide, and scales pour intensity with channel pressure.
