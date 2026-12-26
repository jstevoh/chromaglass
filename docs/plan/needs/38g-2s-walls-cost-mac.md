# 38g-2s: the plate's build time on Metal with the shared walls in
Need: mac
Mac: air
Item: 38g-2s
Run: npm run wgsl -- --time
Waits: the whole display's median build time on the Air, against 2.11 s read there on 2026-12-15 (50e-4), before the walls between pressed pockets
Added: 2026-12-25

The shared walls (`83df0f7`) made the closeup's first picture 12 times slower and its draws 8 times slower on software WebGPU, and the loops that replaced their unrolled calls brought both back. Metal has not been read either way. A median near 2.11 s says the walls now cost a real GPU's compiler nothing much; one well over it says the loops need another look there. The run salts its source, so Metal's kept shaders do not answer for it.
