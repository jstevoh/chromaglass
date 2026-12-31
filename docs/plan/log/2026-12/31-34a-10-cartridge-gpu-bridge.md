# 34a-10: WebGPU Solver-to-Cartridge Bridge & 6 Part-1 Liquid Physics Cartridges

Ships: 34a-10

Wires the ChromaGlass Cartridge runtime directly into the live WebGPU render graph (`WebGPUPlate` → `WebGPUPostChain` → `engine/frame/draw.ts`) so solver-driven WGSL Cartridges can read the real Hele-Shaw fluid simulation's live GPU textures at zero copy cost while inheriting ChromaGlass's Kodak film stocks, projector dimmer, Night Lamp glass, flash guard, and keystone mapping:

- **`src/gpu/plate.ts`:** Exposes zero-allocation read-only `leadFields` getter (`layers[0]`: packed `vel`, `dye`, and `derived` surface normals / meniscus / optical height).
- **`src/gpu/wgsl/cartridge.ts`:** Defines the fixed 10-binding `@group(0)` WebGPU Cartridge ABI (`plateTex`, `fluidVel`, `fluidDye`, `fluidField`, `prevFrame`, `audioTex`, `noiseTex`, plus 96-float `CartridgeUniforms` carrying audio/beat/palette and 64 parameter slots) and `wrapCartridgeWgsl()`.
- **`src/gpu/cartridgePass.ts`:** Lazy `WebGPUCartridgePass` allocated only when a Cartridge is active and disposed immediately on unload (zero passes, zero VRAM, zero allocations on default shows). Compiles user WGSL safely inside `device.pushErrorScope('validation')`.
- **`src/lib/cartridgeBridge.ts`:** Pure zero-React runtime store and `window.__cgCartridge` handle (`load`, `loadBuiltIn`, `listBuiltIns`, `setParams`, `setMix`, `setAudio`, `unload`, `status`).
- **`src/gpu/wgsl/physicsCartridges.ts`:** Ships all 6 Part-1 Proven Liquid Physics modes running live on `fluidVel` + `fluidDye` + `fluidField` + `plateTex`: `rheoscopic-mica`, `schlieren-optics`, `elastic-turbulence`, `oobleck-fingers`, `active-nematics`, and `cholesteric-opal`.

## Found
- **34a-10** (M, open): WebGPU Solver-to-Cartridge Bridge (`WebGPUCartridgePass`, `plate.leadFields`, `cartridgeBridge`, and 6 Part-1 solver-driven liquid physics WGSL cartridges).
- **34a-10a** (S, open): expose `uFluidVel` / `uFluidField` preview and Part-1 solver-driven presets in standalone `public/cartridges.html` Studio v2.3 and `kit/cartridge-mcp.mjs`, plus optional Cartridge picker UI in Settings/Perform.

## Notes
- **34a-10**: Zero visual or performance change on every existing preset when no Cartridge is loaded (`same-look`). Verified by compiling all 7 WGSL Cartridge shaders (default hybrid + all 6 Part-1 physics cartridges) on software WebGPU (`PW_WEBGPU=1`) and running a live WebGPU render pass reading real `fluidVel`/`fluidField`/`plateTex` textures, plus `npm run sizes`, `npm run planlog`, `npm run build`, and `npx tsc --noEmit`.
