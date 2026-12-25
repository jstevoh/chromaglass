# 53-20e: the GPU copy of the film's surfactant step, after the model has it
Need: check
Item: 53-20e
Run: none until 53-20c (`npm run soaptension` with nothing owed) is on main
Waits: the GPU port of the surfactant step and a film elasticity dial with its phone control
Added: 2026-12-25

`npm run soaptension` holds `src/lib/soapFilm.ts` in node. The plate's film is the GPU copy
(`src/gpu/wgsl/soapFilm.ts`), which `npm run soapplate` pins to the model with no elasticity.
Once the model's step is on main, the port needs soapplate's pin widened to a film with an
elasticity, written red first, and a Mac reading of `npm run soapgpu` after. With the dial at 0
the plate stays today's film to the bit.
