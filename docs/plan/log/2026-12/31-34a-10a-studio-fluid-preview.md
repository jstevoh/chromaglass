# 34a-10a: Cartridge Studio v2.3 Simulated Fluid-Field Preview & MCP Spec

Ships: 34a-10a

Extends the standalone zero-install Cartridge Studio (`public/cartridges/studio.js`, `schema.mjs`, `starters.mjs`) and local AI MCP server (`kit/cartridge-mcp.mjs`) to v2.3 so creators can author and preview solver-driven fluid Cartridges directly in the browser without installing anything:

- **`public/cartridges/studio.js`:** Upgraded the simulated ChromaGlass plate pass to a 3-attachment WebGL2 MRT (`COLOR_ATTACHMENT0..2`) rendering `uPlateTex` (unit 3), `uFluidVel` (unit 4: incompressible curl velocity `xy`, speed `z`, thermal heat `w`), and `uFluidField` (unit 5: analytical surface normals `xy`, meniscus ridge `z`, optical height `w`), plus `uFluidDye` alias and automatic detection in `compileShader()`.
- **`public/cartridges/schema.mjs`:** Auto-detects and records `capabilities.fluid` whenever a Cartridge samples `uFluidVel`, `uFluidField`, `uFluidDye`, or WGSL `fluidVel`/`fluidField`/`fluidDye`.
- **`public/cartridges/starters.mjs`:** Added two live Part-1 liquid-physics starters — **Rheoscopic Mica · Fluid Velocity** (`rheoscopic-mica`) and **Schlieren & Opal · Fluid Field** (`schlieren-opal`) — and updated `AI_VIBE_PROMPT` to v2.3.
- **`kit/cartridge-mcp.mjs`:** Updated `list_cartridge_spec` to v2.3 with the live WebGPU `@group(0)` fluid bindings (`plateTex`, `fluidVel`, `fluidDye`, `fluidField`), `wgsl` renderer, and `capabilities.fluid`.

## Found
- **34a-10a** (S, open): expose `uFluidVel` / `uFluidField` preview and Part-1 solver-driven presets in standalone `public/cartridges.html` Studio v2.3 and `kit/cartridge-mcp.mjs`.

## Notes
- **34a-10a**: Zero changes to `src/` app rendering (`same-look`). Verified by running `kit/cartridge-mcp.mjs --self-test`, validating all 7 `STARTERS` against `schema.mjs`, and verifying in headless Chromium WebGL2 that both `rheoscopic-mica` and `schlieren-opal` compile cleanly and render live MRT `uPlateTex` + `uFluidVel` + `uFluidField` frames with zero console/GL errors.
