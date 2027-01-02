# 34a-9a: Cartridge Studio & Schema v2.2 (ISF import, audio mod, Post-FX plate, uNoiseTex, Logo Card)

Ships: 34a-9a

Upgrades the standalone ChromaGlass Cartridge Studio (`public/cartridges.html`, `public/cartridges/schema.mjs`, `public/cartridges/starters.mjs`, `public/cartridges/studio.js`) and adds `public/cartridges/isf.mjs` to ship Schema v2.2 capabilities:

- **1-click ISF (`.fs`) shader importer (`public/cartridges/isf.mjs`):** Parses ISF JSON headers (`float`, `bool`, `long`, `color`, `point2D`, `event`, `image`) and translates `IMG_NORM_PIXEL` / `RENDERSIZE` / `TIME` / `isf_FragNormCoord` / `gl_FragColor` into valid WebGL2 GLSL ES 3.00 Cartridges on file import or stage drag-and-drop.
- **Per-control audio-band modulation (`ctrl.mod`):** Adds `MOD_SOURCES` (`none`, `bass`, `mid`, `treble`, `beat`, `energy`, `onset`) and optional `mod: { source, amount }` validation to `schema.mjs`, inline source/depth controls on every `knob`/`slider` in the Live Control Rack, live manifest JSON sync, and frame-rate modulation in both WebGL2 and 2D Canvas render loops.
- **Built-in `uNoiseTex` (`iChannel2`, 256×256 tileable RGBA) & Post-FX / Optical Lens mode (`uPlateTex`, `iChannel3`):** Generates deterministic tileable RGBA noise synchronously at WebGL2 init, renders a simulated ChromaGlass liquid-light plate FBO underneath Post-FX cartridges when `uPlateTex`/`iChannel3` is sampled, and adds the `Prism CRT Glass · Post-FX Lens` starter.
- **Logo / Pause Card overlay:** Adds a 1-button editable band/venue intermission card over the stage.
- **Offline-first & on-platform docs:** Updates Studio documentation to emphasize offline LAN `.cgcart.json` ownership and strictly on-platform ChromaGlass Community Gallery, Store, and Creator Pass tiers.

## Found
- **34a-9a** (M, open): Cartridge Studio v2.2 — ISF `.fs` shader importer, per-control audio-band modulation, built-in `uNoiseTex`, Post-FX `uPlateTex` optical lens mode, and 1-button Logo/Pause Card.

## Notes
- **34a-9a**: Keeps all changes inside `public/cartridges*` with zero bundle impact on `src/main.tsx` or `npm run startup`. Local hot-reload CLI (`kit/cartridge-dev.mjs`) and Cartridge MCP server ship in the next focused PR.
