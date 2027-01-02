# What a cartridge reads

A cartridge is a file you wrote: a shader, its dials and its looks. This page describes what a
cartridge can read in ChromaGlass today.

The cartridge format is young and may change as ChromaGlass grows.

## How a cartridge is written

One function: `fn cartridge(uv: vec2f) -> vec4f`. ChromaGlass adds the fragment stage, named
`fs`, that returns it, so `fs` is ours. A file that brings a stage of its own (the words
`@fragment`, `@vertex` or `@compute` anywhere in its code, a comment included) is refused
when it is opened, with a sentence that says so. A cartridge declares no bindings of its
own: everything it may read is in the tables below.

`uv` runs 0 to 1 across the picture. A cartridge with no code shows the plate untouched.

## The numbers you are handed (`U`)

One struct, `U`, in this order. A cartridge reads each number by where it sits.

| Name | Type | What it carries |
|---|---|---|
| `U.res` | `vec2f` | the picture's size in pixels |
| `U.time` | `f32` | the clock, in seconds |
| `U.frame` | `f32` | the frame count |
| `U.bpm` | `f32` | the music's tempo, in beats a minute |
| `U.beatPos` | `f32` | beats counted as the music plays; it keeps rising, so take `fract` for the place in the beat |
| `U.barPhase` | `f32` | the same count in bars of four beats |
| `U.onset` | `f32` | a note or drum just began |
| `U.energy` | `f32` | how much is going on in the sound |
| `U.bass` | `f32` | the low band |
| `U.mid` | `f32` | the middle band |
| `U.treble` | `f32` | the high band |
| `U.level` | `f32` | the overall loudness |
| `U.hit` | `f32` | a drum hit |
| `U.gain` | `f32` | the performer's sound sensitivity |
| `U.speed` | `f32` | the performer's speed dial |
| `U.lamp` | `f32` | the lamp's dimmer |
| `U.night` | `f32` | how far the room is set to night |
| `U.mixAmount` | `f32` | how much of your picture is laid over the plate |
| `U.flags` | `f32` | which live fields are bound this frame, as a sum of bits |
| `U.col0` | `vec4f` | the look's first colour |
| `U.col1` | `vec4f` | its second |
| `U.col2` | `vec4f` | its third |
| `U.p` | `array<vec4f, 16>` | your 64 dial values; read one with `param(i)` |

Three of these do not yet carry what their name says: `U.bpm` is a fixed 120, `U.energy`
repeats the middle band and `U.onset` repeats `U.hit` (PLAN 34a-32c). Their readings are still to be put right.

## The textures, samplers and buffer

All in `@group(0)`, at these places.

| Place | Name | What it is |
|---|---|---|
| 1 | `samp` | a sampler that stops at the edge |
| 2 | `repeatSamp` | a sampler that repeats |
| 3 | `plateTex` | the lit plate, as the audience would see it without you |
| 4 | `fluidVel` | the liquid's velocity |
| 5 | `fluidDye` | the liquid's dye |
| 6 | `fluidField` | the surface's normals, its edge and its optical height |
| 7 | `prevFrame` | your own last frame |
| 8 | `audioTex` | the spectrum (at `y = 0.25`) and the waveform (at `y = 0.75`) |
| 9 | `noiseTex` | noise that tiles; sample it with `repeatSamp` |
| 10 | `faradayEta` | the standing waves' height, as a buffer; read it with `sampleFaradayEta(uv)` |
| 11 | `surfaceHeightTex` | the oil layer's thickness; read it with `sampleSurfaceH(uv)` |
| 12 | `mixTex` | how much is oil and how much water; read it with `sampleOilPhase(uv)` |
| 13 | `nematicQTex` | the liquid crystal's order; read it with `sampleNematicQ(uv)` |

A field that is off this frame is bound small and blank, and its helper returns zero: a
cartridge never has to ask first.

## The helpers

`param(idx: u32) -> f32`, `fluidUv(uv: vec2f) -> vec2f`, `fluidPx() -> f32`,
`screenAdvect(uv: vec2f, vel: vec2f, k: f32) -> vec2f`, `safe1(v: f32) -> f32`,
`safe2(v: vec2f) -> vec2f`, `safe3(v: vec3f) -> vec3f`, `safe4(v: vec4f) -> vec4f`,
`sampleFaradayEta(uv: vec2f) -> f32`, `sampleSurfaceH(uv: vec2f) -> f32`,
`sampleOilPhase(uv: vec2f) -> f32`, `sampleNematicQ(uv: vec2f) -> vec4f`.

## Names that are taken

Besides everything above, the opening lines declare `CartridgeUniforms`, `VsOut`, `vs` and
`FLIP_Y`. A cartridge cannot use those four for something of its own, nor any name on this
page: WGSL gives a shader one set of names for its functions, globals and types, and ours sit
above yours in the same file. Names that start `cg_` are set aside for what ChromaGlass adds
later, so it is best never to start a name of your own that way.

## The file

The file is `chromaglass-cartridge`, format 2. Its renderers are `2d`, `shader`, `wgsl` and
`milk`; its control types `knob`, `slider`, `tilt`, `xy`, `toggle`, `button`, `choice`,
`color` and `palette`; the sounds a control can follow `none`, `bass`, `mid`, `treble`,
`beat`, `energy` and `onset`; its tiers `base`, `desktop` and `pro`. Today a file may hold 12
panels, 64 controls, 32 looks and 200,000 characters of code. (The Cartridge Studio takes
more code than that; the app is the smaller of the two.)

The Studio plays all four renderers. The app plays `wgsl`, and names the other three when it
refuses them. In the app a file's knobs and sliders become its dials, in the order the file
lists them, panel by panel: the first is `param(0)`, the next `param(1)`. The other control
types open without harm: the app says which it left out.

This page is kept in step with the app by `npm run cartridgenames`.
